import hashlib
import os
import zlib
import psycopg
from psycopg.types.json import Jsonb
from fastapi import Header, Response
from fastapi.middleware.gzip import GZipMiddleware
from .scoring import analyze
from .accounts import install
from datetime import date as Date
import json
from pathlib import Path
from secrets import token_urlsafe
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Path as PathArg
from fastapi.responses import HTMLResponse, FileResponse, JSONResponse
from pydantic import BaseModel, Field, ConfigDict, model_validator
from redis import Redis, RedisError

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT/"frontend"
ZONES = json.loads((ASSETS/"places.js").read_text().split("=", 1)[1])
TTL = 86400
cache = Redis.from_url(os.environ["REDIS_URL"], socket_timeout=2, socket_connect_timeout=2)
app = FastAPI(title="FairHour")
app.add_middleware(GZipMiddleware, minimum_size=1000)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Member(Strict):
    zone: str = Field(max_length=80)
    start: int = Field(ge=0, lt=1440)
    end: int = Field(gt=0, le=1440)
    days: list[Annotated[int, Field(ge=0, le=6)]] = Field(min_length=1, max_length=7)

    @model_validator(mode="after")
    def check(self):
        if self.zone not in ZONES or self.start >= self.end:
            raise ValueError("Invalid location or working hours")
        return self


class Plan(Strict):
    people: list[Member] = Field(min_length=1, max_length=20)
    period: Literal[2, 4, 8, 12]
    host: int = Field(ge=-1)
    protect: bool
    date: Date
    offset: Literal[0, 330]
    duration: Literal[15, 30, 45, 60, 90]
    slot: int = Field(ge=0, lt=48)
    applied: bool
    index: Literal[0, 1, 2]

    @model_validator(mode="after")
    def check(self):
        if self.host >= len(self.people) or not 2000 <= self.date.year <= 2099:
            raise ValueError("Invalid organizer or date")
        return self


@app.exception_handler(RedisError)
async def unavailable(request, exc):
    return JSONResponse({"detail": "Temporary storage unavailable"}, status_code=503)


@app.post("/api/plans", status_code=201)
def create(plan: Plan):
    token = token_urlsafe(18)
    if not cache.set("plan:"+token, plan.model_dump_json(), ex=TTL, nx=True):
        raise HTTPException(503, "Retry creating the link")
    return {"token": token, "expires_in": TTL}


@app.get("/api/plans/{token}")
def retrieve(token: str = PathArg(pattern=r"^[A-Za-z0-9_-]{24}$")):
    raw = cache.get("plan:"+token)
    if not raw:
        raise HTTPException(404, "Link expired or unavailable")
    return JSONResponse(json.loads(raw), headers={"Cache-Control":"no-store"})



@app.get("/health")
def health():
    return {"ok": True}


@app.post("/api/schedule")
def schedule(plan: Plan):
    inputs = plan.model_dump(mode="json", exclude={"index", "applied"})
    key = "schedule:v1:" + hashlib.sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()
    state = "MISS"
    try:
        data = cache.get(key)
        if data:
            raw = zlib.decompress(data)
            state = "HIT"
    except (RedisError, zlib.error):
        state = "BYPASS"
    if state != "HIT":
        raw = json.dumps(analyze(plan), separators=(",", ":")).encode()
        if state == "MISS":
            try:
                cache.setex(key, 900, zlib.compress(raw))
            except RedisError:
                state = "BYPASS"
    return Response(raw, media_type="application/json",
                    headers={"X-Cache": state, "Cache-Control": "no-store"})


class NamedMember(Member):
    name: str = Field(min_length=1, max_length=40)
    city: str | None = Field(default=None, max_length=100)


class Team(Plan):
    name: str = Field(min_length=1, max_length=40)
    people: list[NamedMember] = Field(min_length=1, max_length=20)


class Workspace(Strict):
    teams: list[Team] = Field(min_length=1, max_length=30)
    active: int = Field(ge=0)
    dark: bool = False

    @model_validator(mode="after")
    def valid_active(self):
        if self.active >= len(self.teams):
            raise ValueError("Select an existing team")
        return self


@app.exception_handler(psycopg.Error)
async def database_error(request, exc):
    return JSONResponse({"detail": "Team storage unavailable"}, status_code=503)


def database():
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=8)


def owner(key):
    return hashlib.sha256(key.encode()).hexdigest()


Key = Annotated[str, Header(alias="X-Workspace-Key", pattern=r"^[A-Za-z0-9_-]{43}$")]
private = {"Cache-Control": "no-store"}


@app.post("/api/workspace", status_code=201)
def create_workspace(data: Workspace):
    key = token_urlsafe(32)
    with database() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS workspaces (
            owner text PRIMARY KEY, data jsonb NOT NULL, version bigint NOT NULL DEFAULT 1)""")
        conn.execute("INSERT INTO workspaces(owner,data) VALUES (%s,%s)",
                     (owner(key), Jsonb(data.model_dump(mode="json"))))
    return JSONResponse(dict(key=key, version=1), status_code=201, headers=private)


@app.get("/api/workspace")
def restore(key: Key):
    with database() as conn:
        row = conn.execute("SELECT data,version FROM workspaces WHERE owner=%s", (owner(key),)).fetchone()
    if not row:
        raise HTTPException(404, "Workspace unavailable")
    return JSONResponse(dict(data=row[0], version=row[1]), headers=private)


@app.put("/api/workspace")
def save(data: Workspace, key: Key, version: int):
    with database() as conn:
        row = conn.execute("""UPDATE workspaces SET data=%s, version=version+1
            WHERE owner=%s AND version=%s RETURNING version""",
            (Jsonb(data.model_dump(mode="json")), owner(key), version)).fetchone()
    if not row:
        raise HTTPException(409, "Restore the latest version first")
    return {"version": row[0]}


@app.delete("/api/workspace", status_code=204)
def remove(key: Key, version: int):
    with database() as conn:
        if not conn.execute("DELETE FROM workspaces WHERE owner=%s AND version=%s",
                            (owner(key), version)).rowcount:
            raise HTTPException(409, "Restore the latest version first")
    return Response(status_code=204)


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def home():
    return (ROOT/"index.html").read_text().replace('<script src="frontend/workspace.js?v=32"></script>',
        '<script src="frontend/temporary.js"></script>')


@app.get("/frontend/{asset}", include_in_schema=False)
def asset_file(asset: str):
    if asset not in {"temporary.js","scheduler.js","workspace.js","workspace.css","places.js","fairhour.png"}:
        raise HTTPException(404)
    return FileResponse(ASSETS/asset)

install(app, database, cache, Workspace)
