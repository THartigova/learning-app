from datetime import date, datetime, timezone
from sqlmodel import SQLModel, Field

class Exam(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    subject_id: int = Field(foreign_key="subject.id")
    title: str
    topics: str = ""
    exam_date: date
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
