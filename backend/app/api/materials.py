from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlmodel import Session, select
from app.core.db import get_session
from app.core.deps import get_current_user
from app.models import User, Subject, Material
from app.schemas.material import MaterialIn, MaterialOut
from app.core.llm import ask_image

import ipaddress, socket
from urllib.parse import urlparse
import httpx
from bs4 import BeautifulSoup
from pydantic import BaseModel

router = APIRouter(prefix="/api/materials", tags=["materials"])


HEADERS = {
            "User-Agent": "StudySpaceBot/1.0 (studijni projekt; kontakt: hartigova.tereza@gmail.com)",
            "Accept": "text/html",
            "Accept-Language": "cs,en;q=0.8",
        }

def out(m: Material) -> MaterialOut:
    return MaterialOut(id=m.id, subject_id=m.subject_id, title=m.title, chars=len(m.text))

@router.get("", response_model=list[MaterialOut])
def list_materials(subject_id: int, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rows = session.exec(
        select(Material).where(Material.user_id == user.id, Material.subject_id == subject_id)
    ).all()
    return [out(m) for m in rows]

@router.post("", response_model=MaterialOut, status_code=201)
def create_material(data: MaterialIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = session.get(Subject, data.subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    m = Material(user_id=user.id, **data.model_dump())
    session.add(m); session.commit(); session.refresh(m)
    return out(m)

@router.delete("/{material_id}", status_code=204)
def delete_material(material_id: int, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    m = session.get(Material, material_id)
    if not m or m.user_id != user.id:
        raise HTTPException(404, "Materiál nenalezen")
    session.delete(m); session.commit()


OCR_PROMPT = """Přepiš veškerý text z obrázku přesně tak, jak je napsaný, česky.
Zachovej strukturu (nadpisy, odrážky, vzorce zapiš čitelně v textu).
Nic nevysvětluj a nic nepřidávej. Vrať jen přepsaný text."""

@router.post("/from-image", response_model=MaterialOut, status_code=201)
async def from_image(
    subject_id: int = Form(...),
    title: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    subject = session.get(Subject, subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    if file.content_type not in ("image/png", "image/jpeg"):
        raise HTTPException(400, "Nahraj PNG nebo JPG")
    data = await file.read()
    if len(data) > 5_000_000:
        raise HTTPException(400, "Soubor je moc velký (max 5MB)")
    text = ask_image(OCR_PROMPT, data, file.content_type).strip()[:30000]
    if len(text) < 20:
        raise HTTPException(422, "Na obrázku se nepodařilo přečíst text")
    m = Material(user_id=user.id, subject_id=subject_id, title=title[:120], text=text)
    session.add(m); session.commit(); session.refresh(m)
    return out(m)


class UrlIn(BaseModel):
    subject_id: int
    title: str
    url: str

def check_public(url: str):
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        raise HTTPException(400, "Zadej platnou adresu")

    try:
        infos = socket.getaddrinfo(p.hostname, None)
    except socket.gaierror:
        raise HTTPException(400, "Adresu se nepodařilo najít")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise HTTPException(400, "Tuhle adresu nelze použít")

@router.post("/from-url", response_model=MaterialOut, status_code=201)
def from_url(data: UrlIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    subject = session.get(Subject, data.subject_id)
    if not subject or subject.user_id != user.id:
        raise HTTPException(404, "Předmět nenalezen")
    check_public(data.url)

    try:
        with httpx.stream("GET", data.url, headers=HEADERS, timeout=10, follow_redirects=False) as r:
            if r.status_code != 200:
                raise HTTPException(422, f"Stránka vrátila chybu {r.status_code}")
            html = b""
            for chunk in r.iter_bytes():
                html += chunk
                if len(html) > 2_000_000:
                    break
    except httpx.HTTPError:
        raise HTTPException(422, "Stránku se nepodařilo stáhnout")

    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
        tag.decompose()
    text = soup.get_text(" ", strip=True)[:30000]
    if len(text) < 200:
        raise HTTPException(422, "Z této stránky se nepodařilo získat text")

    m = Material(user_id=user.id, subject_id=data.subject_id, title=data.title[:120], text=text)
    session.add(m); session.commit(); session.refresh(m)
    return out(m)
