from fastapi import APIRouter, Depends
from sqlmodel import Session, select
from app.core.db import get_session
from app.core.deps import get_current_user
from app.models import User, Flashcard
from app.core.fsrs import schedule

from datetime import datetime, timezone
from fastapi import HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix='/api/cards', tags=["cards"])

@router.get("")
def list_cards(subject_id: int | None = None, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    q = select(Flashcard).where(Flashcard.user_id == user.id)
    if subject_id is not None:
        q = q.where(Flashcard.subject_id == subject_id)
    rows = session.exec(q.order_by(Flashcard.due)).all()
    return [{"id": f.id, "topic": f.topic, "q": f.question, "a": f.answer,
             "due": f.due, "reps": f.reps} for f in rows]

class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=4)

@router.get("/due")
def due_cards(subject_id: int | None = None, user: User = Depends(get_current_user),
              session: Session = Depends(get_session)):
    now = datetime.now(timezone.utc)
    q = select(Flashcard).where(Flashcard.user_id == user.id, Flashcard.due <= now)
    if subject_id is not None:
        q = q.where(Flashcard.subject_id == subject_id)
    rows = session.exec(q.order_by(Flashcard.due).limit(20)).all()
    return [{"id": f.id, "topic": f.topic, "q": f.question, "a": f.answer} for f in rows]

@router.post("/{card_id}/review")
def review(card_id: int, data: ReviewIn, user: User = Depends(get_current_user),
           session: Session = Depends(get_session)):
    card = session.get(Flashcard, card_id)
    if not card or card.user_id != user.id:
        raise HTTPException(404, "Kartička nenalezena")
    schedule(card, data.rating, datetime.now(timezone.utc))
    session.add(card)
    session.commit()
    return {"id": card.id, "due": card.due, "reps": card.reps}