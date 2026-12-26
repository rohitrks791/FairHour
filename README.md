# FairHour • Working hours across borders

[Open the live planner](https://rohitrks791.github.io/FairHour/) · [Run the tests](https://github.com/rohitrks791/FairHour/actions)

When there is no shared working slot, who takes the early or late call? FairHour compares 2,304 possible patterns over 2, 4, 8 or 12 weeks, explains the impact for each person and exports a schedule a team can actually use.

## Plan a series

Choose a planning window on Dashboard or Planner. Each week adds one call. Existing workspaces and older shared links default to four weeks. Switching the window clears the applied schedule so the new dates can be reviewed before export. The dates use the selected reference zone. Member times are recalculated for every date, including daylight saving changes.

In Planner, choose the person running the meeting. By default everyone is weighted equally. Prioritizing the organizer protects their hours after respecting days off, which can move the burden to another person. Review the affected teammates before applying. Dashboard → Team summary creates a copyable message with names and times. Share plan creates a snapshot without names. Neither sends invitations.

Analytics shows weekly conflicts and projected totals. Calendar exports the current series. The original schedule remains active until you apply the proposed plan.

## Run the case study

1. Select **Product team · Sample** and choose **4 weeks** and set Planner to Monday, 4 January 2027 at 22:30 IST for 30 minutes. Use **New team** to build your own roster.
2. In **Team**, check the working hours in San Francisco, London, Berlin and Bengaluru. In **Planner**, the original start is 22:30 IST. No 30-minute interval fits everyone.
3. Compare the best fixed option to the suggested 19:30 / 21:30 IST rotation. Choose **Apply schedule**.
4. Inspect **Analytics** and **Calendar**, export the four events, or restore the original. Change the date to 8 March 2027 to exercise the US daylight saving transition.

| Four meetings | Original minutes outside work | Proposed |
| --- | ---: | ---: |
| San Francisco | 0 | 60 |
| London | 0 | 0 |
| Berlin | 120 | 0 |
| Bengaluru | 120 | 60 |
| Total | 240 | 120 |

These are simulated person-minutes. A team lead should discuss the new early calls with San Francisco before adopting the proposal.

## How it works

- scheduler.js converts each real instant to local wall time using Intl and IANA zones. For each selected date it precomputes 48 starts, using 15-minute segments to handle partial overlaps and date changes.
- The search repeats the pair [A,B] for the selected number of weeks. A=B includes a fixed start. Sort by total minutes on nonworking days, optionally protected organizer minutes outside work, maximum individual minutes outside work, team minutes outside work, then gap and proximity tie-breakers. This is exact within that pattern family, not a global search over arbitrary schedules.
- Fairness is 100 × (1 − worst individual outside minutes / meeting minutes per person), rounded. The score describes the result. Day-off protection has priority even if the score decreases.
- workspace.js renders six views, manages local teams and anonymized URL fragments, and generates CSV, printable reports and calendar files. Map pins use approximate zone coordinates from the public-domain IANA zone.tab with illustrative city overrides in places.js. The world outline is schematic.
- In this version the calendar is local. Apply changes only this browser. Google event links open individual drafts. Importing the ICS creates events and does not update or cancel existing invitations.
- Snapshot links include working days, hours, zones and meeting details without member names. Anyone who receives the link can read that data. Browser storage is local and not encrypted. Avoid confidential data.
- One daytime interval per person, 20 people per team, 2, 4, 8 or 12 weekly meetings, IST or UTC reference, no busy-calendar ingestion, holidays or overnight shifts. Reports extrapolate the sample rather than forecasting future clock changes.

## Repository layout

| Path | Responsibility |
| --- | --- |
| frontend/ | Workspace UI, styles, assets, API adapter and offline scheduler |
| backend/ | FastAPI routes, account sessions and scheduling engine |
| tests/ | Unit, API, authentication and scoring parity checks |
| docs/history/ | Original development bundles |
| legacy/ | Retired prototype, excluded from deployment |
| index.html | Entry point shared by GitHub Pages and FastAPI |

## Develop

Open index.html in a modern browser or serve with python3 -m http.server 8765 --bind 127.0.0.1 then open http://127.0.0.1:8765/. No build or API key required. Publish index.html together with the frontend directory.

Run node --test on Node 24. GitHub Actions checks pushes and pull requests. scheduler.test.js covers the current app. engine.js, engine.test.js and ui.js are retained as the first prototype and are not loaded by the workspace. That prototype measured distance to working hours, a different metric.

## Provenance

FairHour-history.bundle preserves the six initial development commits before the first browser upload. Run git clone docs/history/FairHour-history.bundle original to inspect them. The public branch records browser releases and the CI configuration. FairHour-v2.bundle preserves the workspace development history through the v2 documentation commit. Run git clone docs/history/FairHour-v2.bundle workspace-history to inspect it.

## Full stack

Create a private .env with a random hexadecimal POSTGRES_PASSWORD before starting. Never commit this file.

```sh
( set -C; umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" > .env )
docker compose up --build -d
# Once /health responds on http://127.0.0.1:8766
node tests/integration.cjs
docker compose exec -T app python tests/check.py
```

Open http://127.0.0.1:8766/ for FastAPI or /docs for the API. The Docker volume retains teams across restarts. Removing the volume deletes data. For hosting use Dockerfile with REDIS_URL and DATABASE_URL supplied as private environment variables. Require TLS for external database connections. Use /health for liveness.

FastAPI runs scoring.py with the same ranking rules as scheduler.js. Each schedule sends dates, zones and availability without names. Redis caches results for 15 minutes. Cache failures bypass Redis. Browser scoring remains available on API failure and on GitHub Pages. Short links store unnamed snapshots for up to 24 hours and can disappear earlier if Redis resets.

Cloud backup explicitly saves all teams, including names, in PostgreSQL. Edits stay local until saved again. Store the private key in a password manager. Anyone holding the key can read, replace or delete the backup. The server stores only its hash. Restore replaces local teams. Concurrent changes require restoring before another update. There is no key recovery or automatic sync. This portfolio app has no organization accounts or abuse controls. Use sample data for public evaluations.

## Accounts

FastAPI supports username and password accounts. Use Sign in → Create account and save an 8–128 character password in a password manager. No password recovery yet. Signed-in edits save automatically. Guest storage and legacy backup keys are separate. Passwords use Argon2id. Redis stores session references for up to seven days and can evict sessions earlier. Set COOKIE_SECURE=1 behind HTTPS outside Render. Run node tests/auth-check.cjs against local Docker with synthetic accounts.

Google Identity Services is optional. Configure a Web OAuth client for the deployed origin and set GOOGLE_CLIENT_ID in the hosting environment. Do not publish a personal support email. The button stays hidden until configured. Accounts are keyed by Google subject and never merged by email.
