from fastapi import APIRouter, Depends
from sqlmodel import Session, select
from app.core.db import get_session
from app.core.deps import get_current_user
from app.models import User, Flashcard

router = APIRouter(prefix='/api/cards', tags=["cards"])

@router.get("")
def list_cards(subject_id: int, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rows = session.exec(
        select(Flashcard).where(Flashcard.user_id == user.id, Flashcard.subject_id == subject_id)
        .order_by(Flashcard.due)
    ).all()
    return [{"id": f.id, "topic": f.topic, "q": f.question, "a": f.answer,
             "due": f.due, "reps": f.reps} for f in rows]