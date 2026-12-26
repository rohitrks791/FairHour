# FairHour
Who keeps taking the late call? Compare a fixed weekly UTC meeting with a rotation that shares minutes outside working hours.

## Design
For an individual distributed team, show four dates, local start times, totals per city and the worst individual burden. Enumerate 30-minute starts, then use a greedy weekly choice to minimize the highest accumulated burden, breaking ties by total burden and proximity to the original slot. Keep the original plan if it scores better. Show the trade-off transparently. Export individual events as one calendar file.

## Run and share
Open index.html in a modern browser, or serve this directory with python3 -m http.server 8765 --bind 127.0.0.1 and visit http://127.0.0.1:8765. No installation or account needed. For a public plan link, serve the three app files (index.html, engine.js, ui.js) on a public static host. A localhost link works only on your machine.

## Demo
Select December 28, 2026, 17:00 UTC with San Francisco, London and Bengaluru. Compare fixed and proposed views. The worst cumulative shift drops from 24h to 12h. Export downloads whichever schedule is visible. Repeated city selections count as separate participants.

## Constraints
Each date tries to keep individual shifts within four hours where feasible. The planner tests alternating offsets of one hour if no individual total increases. This is a heuristic, not a proof of optimality. Times are evaluated at the start of each 30-minute meeting using browser zone data. Check local days, holidays and clock transitions before inviting anyone.

## Verify
Run node --test with Node 24. GitHub Actions runs this on pushes and pull requests.
The default input and schedule dates use India Standard Time (UTC+05:30). Switch to UTC to see the same instant. The optimizer uses UTC calendar days.
Original six commits: run `git clone FairHour-history.bundle original` and `git -C original log --oneline` to inspect the development history before the browser upload.
