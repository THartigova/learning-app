from fastapi import Cookie, Depends, HTTPException
from sqlmodel import Session
from fastapi.security import OAuth2PasswordBearer

from app.core.db import get_session
from app.core.security import decode_token
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

def get_current_user(
        access_token: str | None = Cookie(default=None),
        session: Session = Depends(get_session),
) -> User:
    print("COOKIE:", bool(access_token))
    print("USER_ID:", decode_token(access_token) if access_token else None)
    user_id = decode_token(access_token) if access_token else None
    user = session.get(User, user_id) if user_id else None
    if not user:
        raise HTTPException(status_code=401, detail="Nepřihlášen")
    return user