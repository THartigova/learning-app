from datetime import datetime, timezone
from sqlmodel import SQLModel, Field


class StudyLog(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    subject_id: int | None = Field(default=None, foreign_key="subject.id")
    kind: str = "pomodoro"            # pomodoro | review | feynman | mock
    minutes: int = 25
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))