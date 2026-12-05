import json
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, select
from app.core.db import get_session
from app.core.deps import get_current_user
from app.core.limits import rate_limit
from app.core.llm import ask_json
from app.models import User, Subject, Material, Flashcard

router = APIRouter(prefix="/api/sessions", tags=["sessions"])

class GenerateIn(BaseModel):
    subject_id: int
    topic: str = Field(min_length=1, max_length=200)
    minutes: int = Field(default=30, ge=10, le=90)

PROMPT = """Připrav studijní session pro studenta střední školy.
Téma: {topic}
Délka: {minutes} minut

Použij POUZE informace z materiálu níže. Nic si nevymýšlej.
Vytvoř:
- "key_points": 4 až 6 klíčových bodů tématu (každý max 25 slov),
- "cards": {n} kartiček {{"q": otázka, "a": stručná odpověď}} seřazených od jednodušších po těžší.
Pokud materiál téma vůbec nepokrývá, vrať prázdná pole.
Piš česky. Vrať POUZE JSON ve tvaru {{"key_points": [...], "cards": [...]}}.

MATERIÁL:
{material}"""

@router.post("/generate")
def generate(data: GenerateIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = session.get(Subject, data.subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    mats = session.exec(
        select(Material).where(Material.user_id == user.id, Material.subject_id == data.subject_id)
    ).all()
    if not mats:
        raise HTTPException(400, "V předmětu nejsou vložený žádné materiály")

    rate_limit(user.id, "generate", 20)

    material = "\n\n".join(f"## {m.title}\n{m.text}" for m in mats)[:12000]
    n = max(4, min(12, data.minutes // 3))

    try:
        result = ask_json(PROMPT.format(topic=data.topic, minutes=data.minutes, n=n, material=material))
    except json.JSONDecodeError:
        raise HTTPException(502, "AI vrátila neplatný formát odpovědi, zkus to znovu")

    points = [str(p) for p in result.get("key_points", [])] if isinstance(result, dict) else []
    cards = [
        {"q": str(c["q"]), "a": str(c["a"])}
        for c in (result.get("cards", []) if isinstance(result, dict) else [])
        if isinstance(c, dict) and "q" in c and "a" in c
    ]
    if not cards: 
        raise HTTPException(422, "V materiálech k tomuto tématu nic není. Přidej materiál nebo zvol jiné téma")
    saved = []
    for c in cards:
        f = Flashcard(user_id=user.id, subject_id=data.subject_id,
                      topic=data.topic, question=c["q"], answer=c["a"])
        session.add(f)
        saved.append(f)
    session.commit()
    for f in saved:
        session.refresh(f)
    return {"topic": data.topic,
             "key_points": points, 
             "cards": [{"id": f.id, "q": f.question, "a": f.answer} for f in saved]}