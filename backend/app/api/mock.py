from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from app.core.deps import get_current_user, get_session
from app.core.llm import ask_json
from app.models import Material, Subject, User, MockExam, MockQuestion

router = APIRouter(prefix="/api/mock", tags=["mock"])

class GenIn(BaseModel):
    subject_id: int
    n: int = Field(default=8, ge=3, le=15)

class SubmitIn(BaseModel):
    answers: dict[int, int]

@router.post("/generate", status_code=201)
def generate(data: GenIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = session.get(Subject, data.subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    mats = session.exec(select(Material).where(Material.subject_id == subject.id)).all()
    context = "\n\n".join(m.text for m in mats)[:8000] 
    if len(context) < 200:
        raise HTTPException(422, "Nejdříve do předmětu přidej dostatek materiálů")

    prompt = f"""Vytvoř zkušební test z předmětu "{subject.name}" podle těchto materiálů:
    {context}

    Vytvoř {data.n} otázek se 4 možnostmi, právě jedna je správná. Pokrývej různá témata.
    Špatné možnosti musí být věrohodné. Piš česky.
    Vrať POUZE JSON:
    {{"questions": [{{"topic": "krátký název tématu", "text": "otázka",
    "options": ["a","b","c","d"], "correct": 0, "explanation": "proč je správná"}}]}}"""
    result = ask_json(prompt)

    good = []
    for q in result.get("questions", []):
        opts = q.get("options")
        c = q.get("correct")
        if isinstance(opts, list) and len(opts) == 4 and isinstance(c, int) and 0 <= c <= 3 and q.get("text"):
            good.append(q)
    if len(good) < 3:
        raise HTTPException(422, "AI nevytvořila použitelné otázky, zkus to znovu")

    exam = MockExam(user_id=user.id, subject_id=subject.id, time_limit_min=max(5, round(len(good) * 1.5)))
    session.add(exam); session.commit(); session.refresh(exam)
    rows = []
    for q in good:
        row = MockQuestion(exam_id=exam.id, topic=str(q.get("topic", "Obecné"))[:60], text=q["text"], options=[str(o) for o in q["options"]], correct=q["correct"], explanation=str(q.get("explanation", "")))
        session.add(row); rows.append(row)
    session.commit()
    for r in rows:
        session.refresh(r)

    return {"id": exam.id, "time_limit_min": exam.time_limit_min,
            "questions": [{"id": r.id, "topic": r.topic, "text": r.text, "options": r.options} for r in rows]}

@router.post("/{exam_id}/submit")
def submit(exam_id: int, data: SubmitIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    exam = session.get(MockExam, exam_id)
    if not exam or exam.user_id != user.id:
        raise HTTPException(404, "Test nenalezen")
    if exam.finished_at:
        raise HTTPException(409, "Test byl už odevdán")
    qs = session.exec(select(MockQuestion).where(MockQuestion.exam_id == exam.id)).all()

    score, by_topic, review = 0, {}, []
    for q in qs:
        q.chosen = data.answers.get(q.id)
        ok = q.chosen == q.correct
        score += ok
        t = by_topic.setdefault(q.topic, {"right": 0, "total": 0})
        t["total"] += 1; t["right"] += ok
        review.append({"id": q.id, "text": q.text, "options": q.options, "chosen": q.chosen,
                       "correct": q.correct, "explanation": q.explanation, "ok": ok})
        session.add(q)
    exam.score = score
    exam.finished_at = datetime.now(timezone.utc)
    session.add(exam); session.commit()

    weak = [t for t, v in by_topic.items() if v["right"] / v["total"] < 0.6]
    return {"score": score, "total": len(qs), "by_topic": by_topic, "weak": weak, "review": review}