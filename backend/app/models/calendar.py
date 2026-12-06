from datetime import datetime, timezone
from sqlmodel import SQLModel, Field

def now():
    return datetime.now(timezone.utc)

class CalendarFeed(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    name: str = "Kalendář"
    url: str
    last_sync: datetime | None = None

class CalendarEvent(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    feed_id: int = Field(foreign_key="calendarfeed.id", index=True)
    title: str
    start: datetime
    end: datetime