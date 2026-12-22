import math
from datetime import datetime, timedelta, timezone

DECAY = -0.5
FACTOR = 0.9 ** (1 / DECAY) - 1

w = [0.4, 1.2, 3.1, 15.0, 7.0, 0.5, 1.0, 0.03, 1.6, 0.14, 1.0, 2.0, 0.1, 0.3, 1.5, 0.2, 2.8, 0.0, 0.0]

def retrievability(elapsed_days, stability):
    if stability <= 0:
        return 0.0
    return (1 + FACTOR * elapsed_days / stability) ** DECAY

def clamp_d(d):
    return min(10.0, max(1.0, d))

def next_interval(stability, desired_retention=0.9):
    return stability / FACTOR * (desired_retention ** (1 / DECAY) - 1)

def initial_stability(rating):
    return w[rating - 1]

def initial_difficulty(rating):
    return clamp_d(w[4] - math.exp(w[5] * (rating - 1)) + 1)

def next_difficulty(d, rating):
    delta = -w[6] * (rating - 3)
    damped = (10 - d) * delta / 9
    return clamp_d(w[7] * initial_difficulty(4) + (1 - w[7]) * (d + damped))

def stability_after_recall(d, s, r, rating):
    d = clamp_d(d)
    hard = w[15] if rating == 2 else 1
    easy = w[16] if rating == 4 else 1
    return s * (1 + math.exp(w[8]) * (11 - d) * s ** -w[9] * (math.exp((1 - r) * w[10]) - 1) * hard * easy)

def stability_after_forget(d, s, r):
    d = clamp_d(d)
    return min(
        w[11] * d ** -w[12] * ((s + 1) ** w[13] - 1) * math.exp((1 - r) * w[14]),
        s / math.exp(w[17] * w[18]),
    )


def schedule(card, rating: int, now: datetime) -> None:
    is_new = card.last_review is None or card.difficulty <= 0

    if is_new:
        card.stability = initial_stability(rating)
        card.difficulty = initial_difficulty(rating)

    else:
        last = card.last_review
        if last.tzinfo is None:
            last = last.replace(tzinfo=timezone.utc)
        elapsed = max(0.0, (now - last).total_seconds() / 86400)
        r = retrievability(elapsed, card.stability)
        old_d = card.difficulty
        card.difficulty = next_difficulty(old_d, rating)
        if rating == 1:
            card.stability = stability_after_forget(old_d, card.stability, r)
        else:
            card.stability = stability_after_recall(old_d, card.stability, r, rating)

    card.reps += 1
    if rating == 1:
        card.lapses += 1
        card.due = now + timedelta(minutes=10)
    else:
        days = max(1, round(next_interval(card.stability)))
        card.due = now + timedelta(days=days)
    card.last_review = now