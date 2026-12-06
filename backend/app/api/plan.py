from collections import defaultdict
from datetime import datetime, date, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from pydantic import BaseModel, Field

import json, time

from app.core.db import get_session
from app.core.deps import get_current_user
from app.core.planner import make_plan, to_min
from app.core.pace import subject_readiness, plan_for_readiness
from app.core.llm import ask
from app.models import User, Exam, Subject, Lesson, CalendarEvent

router = APIRouter(prefix="/api/plan", tags=["plan"])

@router.get("")
def get_plan(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rows = session.exec(
        select(Exam, Subject)
        .join(Subject, Exam.subject_id == Subject.id)
        .where(Exam.user_id == user.id)
    ).all()
    exams = [{
        "id": e.id,
        "subject_id": s.id,
        "subject": s.name,
        "title": e.title,
        "topics": [t.strip() for t in e.topics.split(",") if t.strip()],
        "date": e.exam_date,
    } for e, s in rows]

    lessons = session.exec(select(Lesson).where(Lesson.user_id == user.id)).all()
    by_weekday = defaultdict(list)
    TZ = ZoneInfo("Europe/Prague")
    by_date = defaultdict(list)
    events = session.exec(select(CalendarEvent).where(CalendarEvent.user_id == user.id)).all()
    for ev in events:
        s, e = ev.start, ev.end
        if s.tzinfo is None: s = s.replace(tzinfo=timezone.utc)
        if e.tzinfo is None: e = e.replace(tzinfo=timezone.utc)
        s, e = s.astimezone(TZ), e.astimezone(TZ)
        d = s.date()
        while d <= e.date():
            lo = s.hour * 60 + s.minute if d == s.date() else 0
            hi = e.hour * 60 + e.minute if d == e.date() else 24 * 60
            if hi > lo:
                by_date[d].append((lo, hi))
            d += timedelta(days=1)

    def busy_for(day: date):
        return list(by_weekday[day.weekday()]) + by_date[day]

    for l in lessons:
        by_weekday[l.weekday].append((to_min(l.start), to_min(l.end)))

    now = datetime.now(ZoneInfo("Europe/Prague"))

    def pace_for(ex, days_left):
        info = subject_readiness(session, user.id, ex["subject_id"], now)
        n, minutes = plan_for_readiness(info["readiness"], days_left)
        return n, minutes, info["weak_topics"]
    return make_plan(exams, now, busy_for, pace_for)


class SessionIn(BaseModel):
    subject: str
    topic: str
    minutes: int

class DescribeIn(BaseModel):
    sessions: list[SessionIn] = Field(max_length=20)


_last_call: dict[int, float] = {}

PROMPT = """Jsi studijní kouč pro studenta střední školy. Ke každé studijní session napiš
JEDNU krátkou větu (max 20 slov) s konkrétním úkolem, který student splní za daný čas.
Piš česky, tykej. Vrať POUZE JSON pole řetězců, ve stejném pořadí a stejné délce jako vstup.

Vstup:
{items}"""

@router.post("/describe")
def describe(data: DescribeIn, user: User = Depends(get_current_user)):
    if time.time() - _last_call.get(user.id, 0) < 20:
        raise HTTPException(429, "Zkus to zachvilku")
    _last_call[user.id] = time.time()

    items = "\n".join(
        f"{i + 1}. {s.subject} – {s.topic} ({s.minutes} min)" for i, s in enumerate(data.sessions)
    )
    text = ask(PROMPT.format(items=items)).strip()
    text = text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        out = json.loads(text)
    except json.JSONDecodeError:
        raise HTTPException(502, "AI vrátila neplátný formát odpovědi. Zkuste znovu")
    if not isinstance(out, list) or len(out) != len(data.sessions):
        raise HTTPException(502, "AI vrátila špatný popis, zkuste znova")
    return {"descriptions": [str(x) for x in out]}