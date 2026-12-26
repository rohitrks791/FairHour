"""Score real instants in each participant's local calendar."""
from datetime import datetime, timezone
from math import floor
from zoneinfo import ZoneInfo


def measure(t, member, duration):
    zone = ZoneInfo(member.zone)
    outside = off = gap = 0
    for delta in range(0, duration, 15):
        local = datetime.fromtimestamp(t / 1000 + delta * 60, zone)
        if (local.weekday() + 1) % 7 not in member.days:
            off += 15
            outside += 15
            continue
        n = local.hour * 60 + local.minute
        outside += 15 - max(0, min(member.end, n + 15) - max(member.start, n))
        gap = max(gap, member.start - n, n + 15 - member.end)
    return dict(outside=outside, off=off, gap=gap)


def analyze(c):
    zero = int(datetime.combine(c.date, datetime.min.time(), timezone.utc).timestamp()) * 1000 - c.offset * 60000
    weeks = []
    for w in range(c.period):
        day = []
        for i in range(48):
            t = zero + (w * 7 * 1440 + i * 30) * 60000
            day.append(dict(t=t, i=i, stats=[measure(t, p, c.duration) for p in c.people]))
        weeks.append(day)

    def evaluate(a, b):
        slots = [a, b] * (c.period // 2)
        events = [weeks[w][slot] for w, slot in enumerate(slots)]
        people = [{key: sum(s[key] for s in stats) for key in ('off', 'outside', 'gap')}
                  for stats in zip(*(e['stats'] for e in events))]
        worst = max(p['outside'] for p in people)
        outside = sum(p['outside'] for p in people)
        off = sum(p['off'] for p in people)
        rank = [off]
        if c.protect and c.host >= 0:
            rank.append(people[c.host]['outside'])
        rank.extend([worst, outside, max(p['gap'] for p in people),
                     sum(p['gap'] for p in people),
                     max(s['gap'] for e in events for s in e['stats']),
                     sum(abs(i - c.slot) for i in slots)])
        score = floor(100 * (1 - worst / (c.period * c.duration)) + 0.5)
        return dict(slots=slots, events=events, people=people, outside=outside,
                    worst=worst, off=off, score=score, rank=rank)

    # Keep only ranks while searching, including fixed schedules on the diagonal.
    options = sorted((evaluate(a, b)['rank'], a, b) for a in range(48) for b in range(48))
    steady = next(o for o in options if o[1] == o[2])
    picks = [options[0]]
    if steady != picks[0]:
        picks.append(steady)
    for option in options:
        if len(picks) == 3:
            break
        if all(set(option[1:]) != set(p[1:]) for p in picks):
            picks.append(option)
    choices = [evaluate(a, b) for _, a, b in picks]
    return dict(fixed=evaluate(c.slot, c.slot), best=choices[0], choices=choices,
                weeks=weeks, steady=choices[picks.index(steady)])
