import time
from fastapi import HTTPException

_last: dict[tuple[int, str], float] = {}

def rate_limit(user_id: int, key: str, seconds: int = 20):
    now = time.time()
    if now - _last.get((user_id, key), 0) < seconds:
        raise HTTPException(429, "Chvilku počkej a zkus to znovu")
    _last[(user_id, key)] = now