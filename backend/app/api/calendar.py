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
    name: str = Field(default="Kalendář", max_length=60)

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

def store(user: User, session: Session, feed: CalendarFeed, events):
    for old in session.exec(select(CalendarEvent).where(CalendarEvent.feed_id == feed.id)).all():
        session.delete(old)
    for title, s, e in events:
        session.add(CalendarEvent(user_id=user.id, feed_id=feed.id, title=title, start=s, end=e))
    feed.last_sync = datetime.now(timezone.utc)
    session.add(feed)
    session.commit()

@router.post("", status_code=201)
def add_feed(data: FeedIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rate_limit(user.id, "calendar", 20)
    existing = session.exec(select(CalendarFeed).where(CalendarFeed.user_id == user.id)).all()
    if len(existing) >= 5:
        raise HTTPException(400, "Můžeš připojit max 5 kalendářů")
    url = data.url.strip().replace("webcal://", "https://", 1)
    events = load_events(url)
    feed = CalendarFeed(user_id=user.id, url=url, name=data.name.strip() or "Kalendář")
    session.add(feed); session.commit(); session.refresh(feed)
    store(user, session, feed, events)
    return { "id": feed.id, "events": len(events) }


@router.put("")
def connect(data: FeedIn, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rate_limit(user.id, "calendar", 20)
    url = data.url.strip().replace("webcal://", "https://", 1)
    events = load_events(url)
    store(user, session, url, events)
    return {"events": len(events)}

@router.post("/sync")
def sync_all(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    rate_limit(user.id, "calendar", 20)
    feeds = session.exec(select(CalendarFeed).where(CalendarFeed.user_id == user.id)).all()
    if not feeds:
        raise HTTPException(404, "Žádný kalendář není připojen")
    total, failed = 0, []
    for f in feeds:
        try:
            events = load_events(f.url)
            store(user, session, f, events)
            total += len(events)
        except HTTPException:
            failed.append(f.name)
    return { "events": total, "failed": failed }

@router.get("")
def status(user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    feeds = session.exec(select(CalendarFeed).where(CalendarFeed.user_id == user.id)).all()
    names = {f.id: f.name for f in feeds }
    now = datetime.now(timezone.utc)
    rows = session.exec(
        select(CalendarEvent).where(CalendarEvent.user_id == user.id, CalendarEvent.end >= now)
        .order_by(CalendarEvent.start).limit(10)
    ).all()
    return {
        "feeds": [{"id": f.id, "name": f.name, "last_sync": f.last_sync} for f in feeds],
        "events": [{"id": e.id, "title": e.title, "start": e.start, "end": e.end,
        "calendar": names.get(e.feed_id, "")} for e in rows],
    }

@router.delete("/{feed_id}", status_code=204)
def remove_feed(feed_id: int, user: User = Depends(get_current_user), session: Session = Depends(get_session)):
    feed = session.get(CalendarFeed, feed_id)
    if not feed or feed.user_id != user.id:
        raise HTTPException(404, "Kalendář nenalezen")
    for e in session.exec(select(CalendarEvent).where(CalendarEvent.feed_id == feed_id)).all():
        session.delete(e)
    session.delete(feed)
    session.commit()