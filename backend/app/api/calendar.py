from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import icalendar
import recurring_ical_events
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from app.core.db import get_session
from app.core.deps import get_current_user
from app.core.limits import rate_limit
from app.core.net import fetch_public
from app.models import User, CalendarFeed, CalendarEvent

router = APIRouter(prefix="/api/calendar", tags=["calendar"])
TZ = ZoneInfo("Europe/Prague")

class FeedIn(BaseModel):
    url: str = Field(min_length=10, max_length=1000)

def load_events(url: str):
    data = fetch_public(url)
    now = datetime.now(timezone.utc)
    try:
        cal = icalendar.Calendar.from_ical(data)
        found = recurring_ical_events.of(cal).between(now - timedelta(days=1), now + timedelta(days=30))
    except Exception:
        raise HTTPException(422, "Z adresy se nepodařilo přečíst kalendář")
    out = []
    for ev in found:
        s = ev.get("DTSTART").dt
        if not isinstance(s, datetime):
            continue
        e = ev.get("DTEND").dt if ev.get("DTEND") else s + timedelta(hours=1)
        if not isinstance(e, datetime):
            e = s + timedelta(hours=1)
        if s.tzinfo is None: s = s.replace(tzinfo=TZ)
        if e.tzinfo is None: e = e.replace(tzinfo=TZ)
        out.append((str(ev.get("SUMMARY", "Událost"))[:120], s.astimezone(timezone.utc), e.astimezone(timezone.utc)))
    return out[:500]

def store(user: User, session: Session, url: str, events):
    for old in session.exec(select(CalendarEvent).where(CalendarEvent.user_id == user.id)).all():
        session.delete(old)
    for title, s, e in events:
        session.add(CalendarEvent(user_id=user.id, title=title, start=s, end=e))
    feed = session.exec(select(CalendarFeed).where(CalendarFeed.user_id == user.id)).first()
    if not feed:
        feed = CalendarFeed(user_id=user.id, url=url)
    feed.url = url
    feed.last_sync = datetime.now(timezone.utc)
    session.add(feed)
    session.commit()


@router.put("")
def connect(data: FeedIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rate_limit(user.id, "calendar", 20)
    url = data.url.strip().replace("webcal://", "https://", 1)
    events = load_events(url)
    store(user, session, url, events)
    return {"events": len(events)}

@router.post("/sync")
def sync(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rate_limit(user.id, "calendar", 20)
    feed = session.exec(select(CalendarFeed).where(CalendarFeed.user_id == user.id)).first()
    if not feed:
        raise HTTPException(404, "Kalendář není připojen")
    events = load_events(feed.url)
    store(user, session, feed.url, events)
    return {"events": len(events)}

@router.get("")
def status(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    feed = session.exec(select(CalendarFeed).where(CalendarFeed.user_id == user.id)).first()
    now = datetime.now(timezone.utc)
    rows = session.exec(
        select(CalendarEvent).where(CalendarEvent.user_id == user.id, CalendarEvent.end >= now)
        .order_by(CalendarEvent.start).limit(10)
    ).all()
    return {
        "connected": feed is not None,
        "last_sync": feed.last_sync if feed else None,
        "events": [{"id": e.id, "title": e.title, "start": e.start, "end": e.end} for e in rows],
    }

@router.delete("", status_code=204)
def disconnect(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    for e in session.exec(select(CalendarEvent).where(CalendarEvent.user_id == user.id)).all():
        session.delete(e)
    feed = session.exec(select(CalendarFeed).where(CalendarFeed.user_id == user.id)).first()
    if feed:
        session.delete(feed)
    session.commit()