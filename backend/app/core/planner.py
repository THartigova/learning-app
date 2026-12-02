from datetime import date, timedelta, datetime
from typing import Callable

DAY_CAP = 90        # maximum minut uceni
SESSION = 30        # delka session
BREAK = 10          # pauza 

def to_min(t: str) -> int:
    h, m = t.split(":")
    return int(h) * 60 + int(m)

def fmt(m: int) -> str:
    return f"{m // 60:02d}:{m % 60:02d}"

def free_gaps(day: date, busy: list[tuple[int, int]], earliest: int = 0):
    lo, hi = (9 * 60, 20 * 60) if day.weekday() >= 5 else (15 * 60, 20 * 60)
    lo = max(lo, earliest)
    gaps, cur = [], lo
    for s, e in sorted(busy):
        if e <= cur:
            continue
        if s > cur:
            gaps.append((cur, min(s, hi)))
        cur = max(cur, e)
        if cur >= hi:
            break
    if cur < hi:
        gaps.append((cur, hi))
    return [(a, b) for a, b in gaps if b - a >= SESSION]


def make_plan(exams, now: datetime, busy_for):
    today = now.date()
    now_min = now.hour * 60 + now.minute + 15
    sessions = []
    placed: dict[date, list[tuple[int, int]]] = {}   
    for ex in sorted(exams, key=lambda e: e["date"]):
        days = [today + timedelta(d) for d in range((ex["date"] - today).days)]
        if not days:
            continue
        n = min(5, len(days))
        topics = ex["topics"] or [ex["title"]]
        for i in range(n):
            idx = len(days) - 1 if n == 1 else round(i * (len(days) - 1) / (n - 1))
            slot = None
            while idx >= 0 and slot is None:          
                day = days[idx]
                used = placed.get(day, [])
                if len(used) * SESSION < DAY_CAP:
                    gaps = free_gaps(day, busy_for(day) + used, now_min if day == today else 0)
                    if gaps:
                        slot = (day, gaps[0][0])
                if slot is None:
                    idx -= 1
            if slot is None:
                continue
            day, start = slot
            placed.setdefault(day, []).append((start, start + SESSION + BREAK))
            last = i == n - 1
            sessions.append({
                "date": day.isoformat(),
                "start": fmt(start),
                "end": fmt(start + SESSION),
                "exam_id": ex["id"],
                "subject": ex["subject"],
                "topic": "Opakování před testem" if last else topics[i % len(topics)],
                "minutes": SESSION,
            })
    return sorted(sessions, key=lambda s: (s["date"], s["start"]))