"""
FastAPI backend for the AI Interview Proctoring System.
Handles REST API, WebSocket connections, and serves the React frontend.
"""

import asyncio
import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Dict, Set
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from models import (
    create_session, get_session, add_event, get_score_for_event, sessions
)
from detection import process_frame

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# ── Preload AI models on startup ────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀 Starting AI Proctor backend...")
    logger.info("⏳ Pre-loading AI models (this may take a moment on first run)...")
    try:
        from detection import _get_face_mesh, _get_yolo_model
        _get_face_mesh()
        _get_yolo_model()
        logger.info("✅ AI models loaded successfully!")
    except Exception as e:
        logger.warning(f"⚠️ Model preload failed (will retry on first frame): {e}")
    yield


app = FastAPI(title="AI Interview Proctor", lifespan=lifespan)

# CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── WebSocket Connection Manager ────────────────────────────────────
class ConnectionManager:
    """Manages WebSocket connections for candidates and dashboards."""

    def __init__(self):
        # session_id -> set of dashboard websockets
        self.dashboard_connections: Dict[str, Set[WebSocket]] = {}
        # session_id -> candidate websocket
        self.candidate_connections: Dict[str, WebSocket] = {}

    async def connect_dashboard(self, session_id: str, ws: WebSocket):
        await ws.accept()
        if session_id not in self.dashboard_connections:
            self.dashboard_connections[session_id] = set()
        self.dashboard_connections[session_id].add(ws)
        logger.info(f"Dashboard connected for session {session_id}")

    async def connect_candidate(self, session_id: str, ws: WebSocket):
        await ws.accept()
        self.candidate_connections[session_id] = ws
        logger.info(f"Candidate connected for session {session_id}")

    def disconnect_dashboard(self, session_id: str, ws: WebSocket):
        if session_id in self.dashboard_connections:
            self.dashboard_connections[session_id].discard(ws)
        logger.info(f"Dashboard disconnected for session {session_id}")

    def disconnect_candidate(self, session_id: str):
        self.candidate_connections.pop(session_id, None)
        logger.info(f"Candidate disconnected for session {session_id}")

    async def broadcast_to_dashboard(self, session_id: str, message: dict):
        """Send a message to all dashboard connections for a session."""
        if session_id not in self.dashboard_connections:
            return
        dead = set()
        for ws in self.dashboard_connections[session_id]:
            try:
                await ws.send_json(message)
            except Exception:
                dead.add(ws)
        self.dashboard_connections[session_id] -= dead


manager = ConnectionManager()


# ── Pydantic Models ─────────────────────────────────────────────────
class CreateSessionRequest(BaseModel):
    candidate_name: str = "Anonymous"


# ── REST API ────────────────────────────────────────────────────────
@app.post("/api/sessions")
async def api_create_session(req: CreateSessionRequest):
    """Create a new interview session."""
    session = create_session(req.candidate_name)
    logger.info(f"Created session: {session.session_id} for {session.candidate_name}")
    return {
        "session_id": session.session_id,
        "candidate_name": session.candidate_name,
        "created_at": session.created_at,
    }


@app.get("/api/sessions/{session_id}")
async def api_get_session(session_id: str):
    """Get session state."""
    session = get_session(session_id)
    if not session:
        return JSONResponse(status_code=404, content={"error": "Session not found"})
    return {
        "session_id": session.session_id,
        "candidate_name": session.candidate_name,
        "score": session.score,
        "is_active": session.is_active,
        "created_at": session.created_at,
        "events": [
            {
                "event_type": e.event_type,
                "description": e.description,
                "score_delta": e.score_delta,
                "timestamp": e.timestamp,
            }
            for e in session.events
        ],
    }


@app.get("/api/sessions")
async def api_list_sessions():
    """List all sessions."""
    return [
        {
            "session_id": s.session_id,
            "candidate_name": s.candidate_name,
            "score": s.score,
            "is_active": s.is_active,
            "created_at": s.created_at,
            "event_count": len(s.events),
        }
        for s in sessions.values()
    ]


# ── WebSocket: Candidate ────────────────────────────────────────────
@app.websocket("/ws/candidate/{session_id}")
async def ws_candidate(ws: WebSocket, session_id: str):
    """
    Candidate WebSocket endpoint.
    Receives:
      - {"type": "event", "event_type": "tab_switch"|"window_blur", ...}
      - {"type": "frame", "data": "<base64 jpeg>"}
    """
    session = get_session(session_id)
    if not session:
        await ws.close(code=4004, reason="Session not found")
        return

    await manager.connect_candidate(session_id, ws)

    # Notify dashboard that candidate connected
    await manager.broadcast_to_dashboard(session_id, {
        "type": "status",
        "message": "Candidate connected",
        "timestamp": datetime.now().isoformat(),
    })

    try:
        while True:
            raw = await ws.receive_text()
            data = json.loads(raw)
            msg_type = data.get("type")

            if msg_type == "event":
                # Browser event (tab switch, window blur)
                event_type = data.get("event_type", "unknown")
                description = data.get("description", "")
                score_delta = get_score_for_event(event_type)

                event = add_event(session_id, event_type, description, score_delta)
                if event:
                    alert_msg = {
                        "type": "alert",
                        "event_type": event.event_type,
                        "description": event.description,
                        "score_delta": event.score_delta,
                        "total_score": session.score,
                        "timestamp": event.timestamp,
                    }
                    await manager.broadcast_to_dashboard(session_id, alert_msg)
                    logger.info(f"[{session_id}] Event: {event_type} (+{score_delta}) → total: {session.score}")

            elif msg_type == "frame":
                # Video frame for AI analysis
                frame_data = data.get("data", "")
                if frame_data:
                    # Relay the frame to dashboard for live feed
                    await manager.broadcast_to_dashboard(session_id, {
                        "type": "frame",
                        "data": frame_data,
                    })

                    # Run AI detection in a thread to avoid blocking
                    loop = asyncio.get_event_loop()
                    alerts = await loop.run_in_executor(None, process_frame, frame_data)

                    # Process each detection alert
                    for alert in alerts:
                        score_delta = get_score_for_event(alert["type"])
                        event = add_event(session_id, alert["type"], alert["description"], score_delta)
                        if event:
                            alert_msg = {
                                "type": "alert",
                                "event_type": event.event_type,
                                "description": event.description,
                                "score_delta": event.score_delta,
                                "total_score": session.score,
                                "timestamp": event.timestamp,
                            }
                            await manager.broadcast_to_dashboard(session_id, alert_msg)
                            logger.info(f"[{session_id}] AI Alert: {alert['type']} (+{score_delta})")

    except WebSocketDisconnect:
        manager.disconnect_candidate(session_id)
        await manager.broadcast_to_dashboard(session_id, {
            "type": "status",
            "message": "Candidate disconnected",
            "timestamp": datetime.now().isoformat(),
        })
    except Exception as e:
        logger.error(f"Candidate WS error: {e}")
        manager.disconnect_candidate(session_id)


# ── WebSocket: Dashboard ────────────────────────────────────────────
@app.websocket("/ws/dashboard/{session_id}")
async def ws_dashboard(ws: WebSocket, session_id: str):
    """
    Dashboard WebSocket endpoint.
    Sends: alerts, score updates, video frames, status messages.
    """
    session = get_session(session_id)
    if not session:
        await ws.close(code=4004, reason="Session not found")
        return

    await manager.connect_dashboard(session_id, ws)

    # Send current session state
    await ws.send_json({
        "type": "init",
        "session_id": session.session_id,
        "candidate_name": session.candidate_name,
        "score": session.score,
        "events": [
            {
                "event_type": e.event_type,
                "description": e.description,
                "score_delta": e.score_delta,
                "timestamp": e.timestamp,
            }
            for e in session.events
        ],
    })

    try:
        while True:
            # Keep connection alive; dashboard is read-only but WS needs recv loop
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_dashboard(session_id, ws)
    except Exception as e:
        logger.error(f"Dashboard WS error: {e}")
        manager.disconnect_dashboard(session_id, ws)


# ── Serve React Frontend (production build) ─────────────────────────
frontend_dist = Path(__file__).parent.parent / "frontend" / "dist"

if frontend_dist.exists():
    app.mount("/assets", StaticFiles(directory=str(frontend_dist / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve React app (SPA fallback)."""
        file_path = frontend_dist / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(frontend_dist / "index.html"))
