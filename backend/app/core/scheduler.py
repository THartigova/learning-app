from datetime import datetime, timedelta

def schedule(card, rating: int, now: datetime) -> None:
    """Dodat FSRS pro efektivni learning"""
    card.last_review = now
    if rating == 1:
        card.lapses += 1
        card.reps = 0
        card.stability = 1.0
        card.due = now + timedelta(minutes=10)
        return
    mult = {2: 1.2, 3: 2.0, 4: 3.0}[rating]
    card.reps += 1
    card.stability = max(1.0, round(card.stability * mult, 1))
    card.due = now + timedelta(days=card.stability)