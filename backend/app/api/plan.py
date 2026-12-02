from collections import defaultdict
from datetime import datetime, date
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.core.db import get_session
from app.core.deps import get_current_user
from app.core.planner import make_plan, to_min
from app.models import User, Exam, Subject, Lesson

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
        "subject": s.name,
        "title": e.title,
        "topics": [t.strip() for t in e.topics.split(",") if t.strip()],
        "date": e.exam_date,
    } for e, s in rows]

    lessons = session.exec(select(Lesson).where(Lesson.user_id == user.id)).all()
    by_weekday = defaultdict(list)

    for l in lessons:
        by_weekday[l.weekday].append((to_min(l.start), to_min(l.end)))

    def busy_for(day: date):
        return list(by_weekday[day.weekday()])

    now = datetime.now(ZoneInfo("Europe/Prague"))
    return make_plan(exams, now, busy_for)