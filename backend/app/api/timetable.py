import json
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from app.core.deps import get_current_user
from app.core.llm import ask_image
from app.models import User

from sqlmodel import Session, select
from app.core.db import get_session
from app.models import Subject, Lesson
from app.schemas.subject import TimetableIn

router = APIRouter(prefix="/api/timetable", tags=["timetable"])

PROMPT = """Přečti školní rozvrh z obrázku. Vrať POUZE JSON pole, bez textu okolo:
[{"subject": "Matematika", "weekday": 0, "start": "08:00", "end": "08:45"}]
weekday: 0 = pondělí ... 4 = pátek. Časy ve formátu HH:MM.
Pokud čas nepoznáš, odhadni ho podle pořadí hodin. Názvy předmětů piš celé."""

def dedupe(lessons: list[dict]) -> list[dict]:
    seen, out = set(), []
    for l in lessons:
        key = (str(l.get("subject", "")).strip().lower(), l.get("weekday"), l.get("start"), l.get("end"))
        if key in seen:
            continue
        seen.add(key)
        out.append(l)
    return out

@router.post("/parse")
async def parse(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    if file.content_type not in ("image/png", "image/jpeg"):
        raise HTTPException(400, "Nahraj PNG nebo JPG")
    data = await file.read()
    if len(data) > 5_000_000:
        raise HTTPException(400, "Soubor je až moc velký (max 5MB)")
    text = ask_image(PROMPT, data, file.content_type)
    text = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        return {"lessons": dedupe(json.loads(text))}
    except json.JSONDecodeError:
        raise HTTPException(502, "Chyba u LLM: neplatný formát, zkus to znovu")


@router.post("/confirm", status_code=201)
def confirm(
    data: TimetableIn,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):

    #starsi predmety smazat kdyz je novy rozvrh
    for old in session.exec(select(Lesson).where(Lesson.user_id == user.id)).all():
        session.delete(old)


    #existujici predmet
    subjects = {
        s.name.lower(): s
        for s in session.exec(select(Subject).where(Subject.user_id == user.id)).all()

    }
    seen = set()

    for item in data.lessons:
        name = item.subject.strip()
        if not name or not 0 <= item.weekday <= 6:
            continue
        key = (name.lower(), item.weekday, item.start, item.end)
        if key in seen:
            continue
        seen.add(key)
        subject = subjects.get(name.lower())
        if subject is None:
            subject = Subject(user_id=user.id, name=name)
            session.add(subject)
            session.flush()
            subjects[name.lower()] = subject
        session.add(Lesson(
            user_id=user.id, subject_id=subject.id,
            weekday=item.weekday, start=item.start, end=item.end,
        ))
    session.commit()
    return len(seen)

@router.get("")
def get_timetable(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rows = session.exec(
        select(Lesson, Subject).join(Subject, Lesson.subject_id == Subject.id)
        .where(Lesson.user_id == user.id)
        .order_by(Lesson.weekday, Lesson.start)
    ).all()
    return [
        {"id": l.id, "subject": s.name, "weekday": l.weekday, "start": l.start, "end": l.end}
        for l, s in rows
    ]