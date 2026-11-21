import base64
import hashlib
import hmac
import os
import time

import jwt
from dotenv import load_dotenv

load_dotenv()

SECRET = os.environ["JWT_SECRET"]
ALGORITHM = "HS256"
TOKEN_TTL = 60 * 60 * 24 * 7  


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    key = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return base64.b64encode(salt).decode() + "$" + base64.b64encode(key).decode()


def verify_password(password: str, stored: str) -> bool:
    salt_b64, key_b64 = stored.split("$")
    salt = base64.b64decode(salt_b64)
    expected = base64.b64decode(key_b64)
    key = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return hmac.compare_digest(key, expected)


def create_token(user_id: int) -> str:
    now = int(time.time())
    payload = {"sub": str(user_id), "iat": now, "exp": now + TOKEN_TTL}
    return jwt.encode(payload, SECRET, algorithm=ALGORITHM)


def decode_token(token: str) -> int | None:
    try:
        payload = jwt.decode(token, SECRET, algorithms=[ALGORITHM])
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None