from datetime import datetime, timezone
from sqlmodel import SQLModel, Field

def now():
    return datetime.now(timezone.utc)

class Flashcard(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    subject_id: int = Field(foreign_key="subject.id", index=True)
    topic: str
    question: str
    answer: str
    due: datetime = Field(default_factory=now, index=True)
    stability: float = 0.0
    difficulty: float = 0.0
    reps: int = 0
    lapses: int = 0
    last_review: datetime | None = None
    created_at: datetime = Field(default_factory=now)