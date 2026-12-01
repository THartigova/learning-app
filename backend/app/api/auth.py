import os

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlmodel import Session, select

from app.core.db import get_session
from app.core.deps import get_current_user
from app.core.security import TOKEN_TTL, create_token, hash_password, verify_password
from app.models.user import User
from app.schemas.user import LoginIn, RegisterIn, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])

SECURE = os.getenv("COOKIE_SECURE") == "1"

def set_cookie(response: Response, user_id: int) -> None:
    token = create_token(user_id)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=os.getenv("COOKIE_SECURE") == "1",
        max_age=60 * 60 * 24 * 7,
    )

@router.post("/register", response_model=UserOut, status_code=201)
def register(data: RegisterIn, response: Response, session: Session = Depends(get_session)):
    email = data.email.lower()
    if session.exec(select(User).where(User.email == email)).first():
        raise HTTPException(status_code=409, detail="Tento e-mail už je zaregistrovaný")
    user = User(email=email, name=data.name.strip(), password_hash=hash_password(data.password))
    session.add(user)
    session.commit()
    session.refresh(user)
    set_cookie(response, user.id)
    return user

@router.post("/login", response_model=UserOut)
def login(data: LoginIn, response: Response, session: Session = Depends(get_session)):
    user = session.exec(select(User).where(User.email == data.email.lower())).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Špatný e-mail nebo heslo")
    set_cookie(response, user.id)
    return user

@router.post("/logout", status_code=204)
def logout(response: Response):
    response.delete_cookie("access_token", path="/")

@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user