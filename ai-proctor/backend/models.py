"""
Data models and in-memory session store for the AI Proctor system.
"""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Dict, List, Optional
import uuid


# ── Scoring Constants ────────────────────────────────────────────────
SCORE_TAB_SWITCH = 30
SCORE_WINDOW_BLUR = 30
SCORE_LOOKING_AWAY = 10
SCORE_PHONE_DETECTED = 50
SCORE_MULTIPLE_FACES = 70


# ── Data Classes ─────────────────────────────────────────────────────
@dataclass
class Event:
    """A single suspicious activity event."""
    event_type: str          # "tab_switch", "window_blur", "looking_away", "phone_detected", "multiple_faces"
    description: str
    score_delta: int
    timestamp: str = field(default_factory=lambda: datetime.now().isoformat())


@dataclass
class Session:
    """An interview session."""
    session_id: str = field(default_factory=lambda: str(uuid.uuid4())[:8])
    candidate_name: str = "Anonymous"
    events: List[Event] = field(default_factory=list)
    score: int = 0
    created_at: str = field(default_factory=lambda: datetime.now().isoformat())
    is_active: bool = True


# ── In-Memory Store ──────────────────────────────────────────────────
sessions: Dict[str, Session] = {}


def create_session(candidate_name: str = "Anonymous") -> Session:
    """Create a new interview session."""
    session = Session(candidate_name=candidate_name)
    sessions[session.session_id] = session
    return session


def get_session(session_id: str) -> Optional[Session]:
    """Get a session by ID."""
    return sessions.get(session_id)


def add_event(session_id: str, event_type: str, description: str, score_delta: int) -> Optional[Event]:
    """Add a suspicious activity event to a session."""
    session = sessions.get(session_id)
    if not session:
        return None
    event = Event(
        event_type=event_type,
        description=description,
        score_delta=score_delta,
    )
    session.events.append(event)
    session.score += score_delta
    return event


def get_score_for_event(event_type: str) -> int:
    """Get the score delta for a given event type."""
    score_map = {
        "tab_switch": SCORE_TAB_SWITCH,
        "window_blur": SCORE_WINDOW_BLUR,
        "looking_away": SCORE_LOOKING_AWAY,
        "phone_detected": SCORE_PHONE_DETECTED,
        "multiple_faces": SCORE_MULTIPLE_FACES,
    }
    return score_map.get(event_type, 0)
