# FairHour

**Who takes the late call every week?**

FairHour helps distributed teams share early and late meetings more fairly. Compare a fixed time with a rotating schedule and see who gains or loses time before you commit.

[Try FairHour](https://fairhour-planner.onrender.com/) · [API docs](https://fairhour-planner.onrender.com/docs) · [Tests](https://github.com/rohitrks791/FairHour/actions)

## Four calls, two hours saved

In the sample team, a 30-minute Monday call at 10:30 PM IST runs past working hours in Berlin and Bengaluru. Alternating between 7:30 PM and 9:30 PM IST cuts the team’s combined time outside work **from 4 hours to 2** over four weeks.

| Time outside work | San Francisco | London | Berlin | Bengaluru |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 0 | 0 | 2 hrs | 2 hrs |
| Rotating | 1 hr | 0 | 0 | 1 hr |

Try it with **Product team · Sample** starting January 4, 2027. Choose **4 weeks** and open **Analytics** to compare the schedules.

## Plan your own

1. Add teammates, time zones and working hours.
2. Choose 2, 4, 8 or 12 weeks. FairHour compares 2,304 meeting patterns, accounting for days off and daylight saving.
3. Review the impact on each person, apply a schedule and export it to your calendar.

## Run locally

With Docker Compose installed, run these commands and open [localhost:8766](http://127.0.0.1:8766/).

```sh
( set -C; umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" > .env )
docker compose up --build -d
```

**Stack** · JavaScript · FastAPI · PostgreSQL · Redis · Docker
