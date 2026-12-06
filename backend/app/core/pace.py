from datetime import datetime, timezone
from statistics import mean
from sqlmodel import Session, select

from app.models import Flashcard
from app.models.mock import MockExam, MockQuestion

DECAY = -0.5
FACTOR = 0.9 ** (1 / DECAY) - 1

def retrievability(stability: float, last_review, now: datetime) -> float:
    if not last_review or not stability or stability <= 0:
        return 0.0
    if last_review.tzinfo is None:
        last_review = last_review.replace(tzinfo=timezone.utc)
    t = max(0.0, (now - last_review).total_seconds() / 86400)
    return (1 + FACTOR * t / stability) ** DECAY

def subject_readiness(session: Session, user_id: int, subject_id: int, now: datetime) -> dict:
    cards = session.exec(select(Flashcard).where(
        Flashcard.user_id == user_id, Flashcard.subject_id == subject_id)).all()
    card_r = None
    if cards:
        card_r = mean(
            retrievability(c.stability, c.last_review, now) if c.reps > 0 else 0.0
            for c in cards)

    # 2) poslední odevzdaný mock exam
    exam = session.exec(select(MockExam).where(
        MockExam.user_id == user_id, MockExam.subject_id == subject_id,
        MockExam.finished_at != None).order_by(MockExam.finished_at.desc())).first()   
    mock_r, weak = None, []
    if exam:
        qs = session.exec(select(MockQuestion).where(MockQuestion.exam_id == exam.id)).all()
        if qs:
            mock_r = (exam.score or 0) / len(qs)
            weak = sorted({q.topic for q in qs if q.chosen != q.correct})

    parts = [(card_r, 0.6), (mock_r, 0.4)]
    known = [(v, w) for v, w in parts if v is not None]
    if known:
        total_w = sum(w for _, w in known)
        readiness = sum(v * w for v, w in known) / total_w
    else:
        readiness = 0.3       

    return {"readiness": round(readiness, 2), "cards": None if card_r is None else round(card_r, 2),
            "mock": None if mock_r is None else round(mock_r, 2), "weak_topics": weak}


def plan_for_readiness(readiness: float, days_left: int) -> tuple[int, int]:
    """Vrací (počet session, minut jedna session)."""
    n = 1 + round((1 - readiness) * 4)         
    n = max(1, min(n, max(1, days_left)))     
    minutes = 45 if readiness < 0.4 else 30
    return n, minutes