from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.core.deps import get_current_user, get_session
from app.core.pace import subject_readiness, plan_for_readiness
from app.models import Subject, User

router = APIRouter(prefix="/api/pace", tags=["pace"])

@router.get("/{subject_id}")
def pace(subject_id: int, days_left: int = 7, user: User = Depends(get_current_user),
         session: Session = Depends(get_session)):
    subject = session.get(Subject, subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    info = subject_readiness(session, user.id, subject_id, datetime.now(timezone.utc))
    n, minutes = plan_for_readiness(info["readiness"], days_left)
    return {**info, "sessions": n, "minutes_each": minutes}