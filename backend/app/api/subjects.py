from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select, delete

from app.core.db import get_session
from app.core.deps import get_current_user
from app.models.subject import Lesson, Subject
from app.models import Lesson, Exam, Material, StudyLog
from app.models.user import User
from app.schemas.subject import SubjectIn, SubjectOut

router = APIRouter(prefix="/api/subjects", tags=["subjects"])

@router.get("", response_model=list[SubjectOut])
def list_subjects(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    return session.exec(
        select(Subject).where(Subject.user_id == user.id).order_by(Subject.name)
    ).all()


@router.post("", response_model=SubjectOut, status_code=201)
def create_subject(data: SubjectIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = Subject(user_id=user.id, name=data.name.strip())
    session.add(subject)
    session.commit()
    session.refresh(subject)
    return subject

@router.patch("/{subject_id}", response_model=SubjectOut)
@router.put("/{subject_id}", response_model=SubjectOut)
def rename_subject(
    subject_id: int,
    data: SubjectIn,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    subject = session.get(Subject, subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    name = data.name.strip()
    if not name:
        raise HTTPException(400, "Název předmětu nesmí být prázdný")
    subject.name = name
    session.add(subject)
    session.commit()
    session.refresh(subject)
    return subject

@router.delete("/{subject_id}", status_code=204)
def delete_subject(subject_id: int, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = session.get(Subject, subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    session.exec(delete(Lesson).where(Lesson.subject_id == subject_id))
    session.exec(delete(Material).where(Material.subject_id == subject_id))
    session.exec(delete(Exam).where(Exam.subject_id == subject_id))
    session.exec(delete(StudyLog).where(StudyLog.subject_id == subject_id))
    session.delete(subject)
    session.commit()