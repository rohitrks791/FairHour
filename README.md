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

## Develop

Open index.html in a modern browser or serve with python3 -m http.server 8765 --bind 127.0.0.1 then open http://127.0.0.1:8765/. No build or API key required. Publish index.html, workspace.css, workspace.js, places.js, scheduler.js and fairhour.png together.

Run node --test on Node 24. GitHub Actions checks pushes and pull requests. scheduler.test.js covers the current app. engine.js, engine.test.js and ui.js are retained as the first prototype and are not loaded by the workspace. That prototype measured distance to working hours, a different metric.

## Provenance

FairHour-history.bundle preserves the six initial development commits before the first browser upload. Run git clone FairHour-history.bundle original to inspect them. The public branch records browser releases and the CI configuration. FairHour-v2.bundle preserves the workspace development history through the v2 documentation commit. Run git clone FairHour-v2.bundle workspace-history to inspect it.
