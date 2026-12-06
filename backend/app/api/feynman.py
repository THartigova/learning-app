from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from app.core.deps import get_current_user, get_session
from app.core.llm import ask_json
from app.models import Material, Subject, User

router = APIRouter(prefix="/api/feynman", tags=["feynman"])

class Msg(BaseModel):
    role: str = Field(pattern="^(ai|user)$")
    text: str = Field(max_length=2000)

class TurnIn(BaseModel):
    subject_id: int
    topic: str = Field(min_length=2, max_length=120)
    history: list[Msg] = Field(default_factory=list, max_length=20)

@router.post("/turn")
def turn(data: TurnIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = session.get(Subject, data.subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")

    mats = session.exec(
        select(Material).where(Material.subject_id == subject.id)
    ).all()
    context = "\n\n".join(m.text for m in mats)[:6000]
    chat = "\n".join(f"{'AI' if m.role == 'ai' else 'Student'}: {m.text}"
                     for m in data.history)

    first = not data.history

    prompt = f"""Jsi učitel používající Feynmanovu metodu. iš bez rodových tvarů (nepoužívej „použil/a jsi", formuluj neutrálně). Student má jednoduše vysvětlit téma "{data.topic}".
    Podklady z materiálů (může být prázdné):
    {context}

    Dosavadní rozhovor:
    {chat or '(zatím nic, začni první otázkou)'}

    Úkol:
    1. Pokud je rozhovor prázdný, polož první otevřenou otázku k tématu.
    2. Jinak vyhodnoť poslední odpověď studenta a polož další otázku, která míří na nejasnou nebo chybějící část.
    3. Piš česky, krátce, tykej.
    Vrať POUZE JSON:
    {{"question": "další otázka",
    "clear": ["co student vysvětlil správně a jasně"],
    "unclear": ["co zní nejasně nebo nepřesně"],
    "missing": ["co důležitého chybí"]}}"""

    result = ask_json(prompt)

    return {
        "question": str(result.get("question", "")),
        "clear":   [] if first else list(result.get("clear", []))[:5],
        "unclear": [] if first else list(result.get("unclear", []))[:5],
        "missing": [] if first else list(result.get("missing", []))[:5],
    }
