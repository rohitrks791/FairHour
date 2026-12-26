"""Account sessions and versioned workspaces. Guest backups stay separate."""
import os
import hashlib
from secrets import token_urlsafe
from threading import BoundedSemaphore

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from pydantic import BaseModel, Field
from psycopg.types.json import Jsonb

hasher = PasswordHasher(memory_cost=19456, time_cost=2, parallelism=1)
dummy = hasher.hash(token_urlsafe(32))
capacity = BoundedSemaphore(3)
client = os.getenv("GOOGLE_CLIENT_ID", "")
ttl = 7 * 86400
secure = bool(os.getenv("RENDER")) or os.getenv("COOKIE_SECURE") == "1"
cookie = "__Host-fairhour" if secure else "fairhour-local"


class Login(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_]{3,32}$")
    password: str = Field(min_length=15, max_length=128)


class GoogleLogin(BaseModel):
    credential: str = Field(min_length=50, max_length=8192)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def session_key(request):
    return "session:" + digest(request.cookies.get(cookie, ""))


def reply(**data):
    return JSONResponse(data, headers={"Cache-Control": "no-store"})


def install(app, database, cache, Workspace):
    def identify(request):
        value = cache.get(session_key(request))
        return value.decode() if value else None

    def guard(request):
        if request.headers.get("x-fairhour") != "1":
            raise HTTPException(403, "Missing request header")

    def throttle(request, account):
        guard(request)
        for subject, limit in [(request.client.host, 60), (account, 12)]:
            key = "attempts:" + digest(subject)
            if cache.incr(key) == 1:
                cache.expire(key, 300)
            if cache.ttl(key) < 0:
                cache.expire(key, 300)
            if int(cache.get(key) or 0) > limit:
                raise HTTPException(429, "Please wait five minutes before trying again.")

    def connect():
        conn = database()
        try:
            conn.execute("""CREATE TABLE IF NOT EXISTS accounts (
                id text PRIMARY KEY, label text NOT NULL, password_hash text,
                data jsonb, version bigint NOT NULL DEFAULT 0)""")
            return conn
        except Exception:
            conn.close()
            raise

    def start(request, account):
        token = token_urlsafe(32)
        cache.delete(session_key(request))
        cache.setex("session:" + digest(token), ttl, account)
        response = reply(ok=True)
        response.set_cookie(cookie, token, max_age=ttl, secure=secure, httponly=True, samesite="lax")
        return response

    @app.post("/api/auth/{action}")
    def password(action: str, credentials: Login, request: Request):
        account = "user:" + credentials.username.lower()
        throttle(request, account)
        if action not in ("signup", "login"):
            raise HTTPException(404)
        with capacity, connect() as conn:
            if action == "signup":
                if not conn.execute("""INSERT INTO accounts(id,label,password_hash)
                        VALUES (%s,%s,%s) ON CONFLICT DO NOTHING RETURNING id""",
                        (account, credentials.username, hasher.hash(credentials.password))).fetchone():
                    raise HTTPException(409, "Choose a different username.")
            else:
                row = conn.execute("SELECT password_hash FROM accounts WHERE id=%s", (account,)).fetchone()
                try:
                    hasher.verify(row[0] if row else dummy, credentials.password)
                except VerificationError:
                    raise HTTPException(401, "Incorrect username or password.")
                if not row:
                    raise HTTPException(401)
        return start(request, account)

    @app.post("/api/google")
    def google(credentials: GoogleLogin, request: Request):
        throttle(request, "google:" + request.client.host)
        if not client:
            raise HTTPException(503, "Google sign-in is not configured.")
        try:
            claims = id_token.verify_oauth2_token(credentials.credential, GoogleRequest(), client)
        except ValueError:
            raise HTTPException(401, "Invalid Google credential.")
        if not claims.get("email_verified") or not claims.get("sub"):
            raise HTTPException(401, "Verify your Google account.")
        account = "google:" + claims["sub"]
        with connect() as conn:
            conn.execute("""INSERT INTO accounts(id,label) VALUES (%s,%s)
                            ON CONFLICT(id) DO NOTHING""", (account, claims["email"]))
        return start(request, account)

    @app.get("/api/account")
    def read(request: Request):
        account = identify(request)
        if not account:
            return reply(google=client)
        with connect() as conn:
            row = conn.execute("SELECT label,data,version FROM accounts WHERE id=%s", (account,)).fetchone()
        if not row:
            raise HTTPException(401)
        return reply(label=row[0], data=row[1], version=row[2], identity=digest(account))

    @app.put("/api/account")
    def update(data: Workspace, version: int, request: Request):
        guard(request)
        account = identify(request)
        if not account or request.headers.get("x-account") != digest(account):
            raise HTTPException(401, "Session changed. Reload to sign in.")
        with connect() as conn:
            row = conn.execute("""UPDATE accounts SET data=%s,version=version+1
                WHERE id=%s AND version=%s RETURNING version""",
                (Jsonb(data.model_dump(mode="json")), account, version)).fetchone()
        if not row:
            raise HTTPException(409, "A newer copy exists. Reload to see it.")
        return reply(version=row[0])

    @app.post("/api/logout")
    def logout(request: Request):
        guard(request)
        cache.delete(session_key(request))
        response = reply(ok=True)
        response.delete_cookie(cookie, secure=secure, httponly=True, samesite="lax")
        return response
