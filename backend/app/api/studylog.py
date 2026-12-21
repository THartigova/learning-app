from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from app.core.deps import get_current_user, get_session
from app.models import User
from app.models.studylog import StudyLog

router = APIRouter(prefix="/api/log", tags=["log"])
TZ = ZoneInfo("Europe/Prague")


class LogIn(BaseModel):
    kind: str = Field(pattern="^(pomodoro|review|feynman|mock)$")
    minutes: int = Field(ge=1, le=180)
    subject_id: int | None = None


@router.post("", status_code=201)
def add(data: LogIn, user: User = Depends(get_current_user),
        session: Session = Depends(get_session)):
    session.add(StudyLog(user_id=user.id, **data.model_dump()))
    session.commit()
    return {"ok": True}


@router.get("/summary")
def summary(user: User = Depends(get_current_user),
            session: Session = Depends(get_session)):
    since = datetime.now(timezone.utc) - timedelta(days=30)
    rows = session.exec(select(StudyLog).where(
        StudyLog.user_id == user.id, StudyLog.created_at >= since)).all()

    per_day: dict[str, int] = {}
    for r in rows:
        d = r.created_at.astimezone(TZ).date().isoformat()
        per_day[d] = per_day.get(d, 0) + r.minutes

    today = datetime.now(TZ).date()
    day = today if today.isoformat() in per_day else today - timedelta(days=1)
    streak = 0
    while day.isoformat() in per_day:
        streak += 1
        day -= timedelta(days=1)

    week = sum(v for d, v in per_day.items()
               if (today - datetime.fromisoformat(d).date()).days < 7)
    return {"per_day": per_day, "streak": streak, "week_minutes": week,
            "today_minutes": per_day.get(today.isoformat(), 0)}