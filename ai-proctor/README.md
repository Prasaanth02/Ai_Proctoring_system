# 🛡️ AI Interview Integrity & Proctoring System

AI-powered interview monitoring system that detects suspicious activities during online interviews in real-time.

## Features

- **Tab Switch Detection** — Alerts when candidate switches tabs  
- **Window Focus Monitoring** — Detects browser focus loss  
- **Webcam Monitoring** — Live candidate feed on interviewer dashboard  
- **Eye Gaze Detection** — MediaPipe FaceMesh tracks if candidate looks away  
- **Object Detection** — YOLOv8 detects phones & multiple people in frame  
- **Suspicion Scoring** — Cumulative score with real-time gauge  
- **Interviewer Dashboard** — Live feed, alerts timeline, stats, score gauge  

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite |
| Backend | FastAPI + WebSocket |
| Gaze Detection | MediaPipe FaceMesh |
| Object Detection | YOLOv8n (Ultralytics) |
| Image Processing | OpenCV |
| Database | In-memory (prototype) |

## Quick Start

### Prerequisites
- **Python 3.10+**
- **Node.js 18+**
- **pip** and **npm**

### 1. Install Backend

```bash
cd ai-proctor/backend
pip install -r requirements.txt
```

> ⏳ First run will auto-download the YOLOv8n model (~6MB).

### 2. Install & Build Frontend

```bash
cd ai-proctor/frontend
npm install
npm run build
```

### 3. Start the Server

```bash
cd ai-proctor/backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 4. Open the App

Visit **http://localhost:8000** in your browser.

**Workflow:**
1. Click **Create Session** on the home page
2. Open the **Dashboard** link in a new tab (interviewer view)
3. Open the **Interview** link in another tab (candidate view)
4. Allow webcam access when prompted
5. Watch real-time alerts appear on the dashboard!

### Development Mode (Hot Reload)

For frontend development with hot reload, run both servers:

```bash
# Terminal 1 — Backend
cd ai-proctor/backend
uvicorn main:app --reload --port 8000

# Terminal 2 — Frontend dev server
cd ai-proctor/frontend
npm run dev
```

Frontend dev server runs on `http://localhost:3000` with proxy to backend.

## Scoring System

| Event | Score |
|-------|-------|
| Tab switch | +30 |
| Window blur | +30 |
| Looking away | +10 |
| Phone detected | +50 |
| Multiple people | +70 |

## Architecture

```
Candidate Browser → WebSocket → FastAPI Backend → AI Detection (YOLOv8 + MediaPipe)
                                       ↓
                                  WebSocket → Interviewer Dashboard
```

## Future Enhancements

- Voice-to-text detection of interviewer questions
- LLM answer generation detection
- AI-generated answer detection (stylometric analysis)
- Secure interview browser (Electron)
