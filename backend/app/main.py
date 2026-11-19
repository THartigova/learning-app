from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.core.db import init_db

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()     
    yield

app = FastAPI(title="Learning App", lifespan=lifespan)

@app.get("/api/health")
def health():
    return {"status": "ok"}

