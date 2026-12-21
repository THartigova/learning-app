from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from app.core.db import init_db
from pathlib import Path
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import auth, subjects, timetable, exams, plan, materials, sessions, cards, calendar, feynman, mock, pace, studylog

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()     
    yield

app = FastAPI(title="Learning App", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(subjects.router)
app.include_router(timetable.router)
app.include_router(exams.router)
app.include_router(plan.router)
app.include_router(materials.router)
app.include_router(sessions.router)
app.include_router(cards.router)
app.include_router(calendar.router)
app.include_router(feynman.router)
app.include_router(mock.router)
app.include_router(pace.router)
app.include_router(studylog.router)

@app.get("/api/health")
def health():
    return {"status": "ok"}

STATIC = Path(__file__).resolve().parent.parent / "static"

if STATIC.exists():
    app.mount("/assets", StaticFiles(directory=STATIC / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404)
        file = (STATIC / full_path).resolve()
        if full_path and file.is_file() and STATIC in file.parents:
            return FileResponse(file)
        return FileResponse(STATIC / "index.html")