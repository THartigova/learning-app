from datetime import datetime, timezone
from app.core.fsrs import schedule

class Card:
    reps = 0; lapses = 0; stability = 0.0; difficulty = 0.0
    last_review = None; due = None

c = Card()
schedule(c, 3, datetime.now(timezone.utc))
print(c.reps, c.stability, c.difficulty, c.due)       