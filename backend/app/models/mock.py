from datetime import datetime, timezone
from sqlalchemy import Column, JSON
from sqlmodel import SQLModel, Field

class MockExam(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    subject_id: int = Field(foreign_key="subject.id")
    time_limit_min: int = 15
    created_at: datetime = Field(default_factory= lambda: datetime.now(timezone.utc))
    finished_at: datetime | None = None
    score: int | None = None

class MockQuestion(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    exam_id: int = Field(foreign_key="mockexam.id", index=True)
    topic: str
    text: str
    options: list = Field(sa_column=Column(JSON))
    correct: int                      
    explanation: str = ""
    chosen: int | None = None