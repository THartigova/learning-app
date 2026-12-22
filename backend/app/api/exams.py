from datetime import datetime
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from app.core.db import get_session
from app.core.deps import get_current_user
from app.models import User, Exam, Subject
from app.schemas.exam import ExamIn, ExamOut

router = APIRouter(prefix="/api/exams", tags=["exams"])

@router.get("", response_model=list[ExamOut])
def list_exams(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    today = datetime.now(ZoneInfo("Europe/Prague")).date()
    old = session.exec(select(Exam).where(Exam.user_id == user.id, Exam.exam_date < today)).all()
    for e in old:
        session.delete(e)
    if old:
        session.commit()
    return session.exec(
        select(Exam).where(Exam.user_id == user.id).order_by(Exam.exam_date)
    ).all()

@router.post("", response_model=ExamOut, status_code=201)
def create_exam(data: ExamIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = session.get(Subject, data.subject_id)
    if not subject or subject.user_id != user.id:      
        raise HTTPException(404, "Předmět nenalezen")
    exam = Exam(user_id=user.id, **data.model_dump())
    session.add(exam); session.commit(); session.refresh(exam)
    return exam

@router.delete("/{exam_id}", status_code=204)
def delete_exam(exam_id: int, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    exam = session.get(Exam, exam_id)
    if not exam or exam.user_id != user.id:
        raise HTTPException(404, "Test nenalezen")
    session.delete(exam); session.commit()