import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { ProctorWebSocket } from '../utils/websocket.js';
import ScoreGauge from '../components/ScoreGauge.jsx';
import AlertTimeline from '../components/AlertTimeline.jsx';

const EVENT_ICONS = {
    tab_switch: '🔄',
    window_blur: '👁️',
    looking_away: '👀',
    phone_detected: '📱',
    multiple_faces: '👥',
    status: 'ℹ️',
};

function DashboardPage() {
    const { sessionId } = useParams();
    const [connected, setConnected] = useState(false);
    const [candidateName, setCandidateName] = useState('');
    const [score, setScore] = useState(0);
    const [events, setEvents] = useState([]);
    const [latestFrame, setLatestFrame] = useState(null);
    const [candidateOnline, setCandidateOnline] = useState(false);
    const wsRef = useRef(null);

    // Stat counts
    const tabSwitches = events.filter((e) => e.event_type === 'tab_switch' || e.event_type === 'window_blur').length;
    const gazeAlerts = events.filter((e) => e.event_type === 'looking_away').length;
    const phoneAlerts = events.filter((e) => e.event_type === 'phone_detected').length;
    const faceAlerts = events.filter((e) => e.event_type === 'multiple_faces').length;

    useEffect(() => {
        wsRef.current = new ProctorWebSocket(`/ws/dashboard/${sessionId}`, {
            onOpen: () => setConnected(true),
            onClose: () => setConnected(false),
            onMessage: (data) => {
                switch (data.type) {
                    case 'init':
                        setCandidateName(data.candidate_name);
                        setScore(data.score);
                        setEvents(data.events || []);
                        break;

                    case 'alert':
                        setScore(data.total_score);
                        setEvents((prev) => [
                            ...prev,
                            {
                                event_type: data.event_type,
                                description: data.description,
                                score_delta: data.score_delta,
                                timestamp: data.timestamp,
                            },
                        ]);
                        break;

                    case 'frame':
                        setLatestFrame(data.data);
                        setCandidateOnline(true);
                        break;

                    case 'status':
                        if (data.message?.includes('connected')) {
                            setCandidateOnline(true);
                        } else if (data.message?.includes('disconnected')) {
                            setCandidateOnline(false);
                            setLatestFrame(null);
                        }
                        setEvents((prev) => [
                            ...prev,
                            {
                                event_type: 'status',
                                description: data.message,
                                score_delta: 0,
                                timestamp: data.timestamp,
                            },
                        ]);
                        break;
                }
            },
        });

        return () => wsRef.current?.close();
    }, [sessionId]);

    return (
        <div className="dashboard-page">
            {/* Header */}
            <div className="dashboard-header">
                <h2>📊 Interviewer Dashboard</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className={`badge ${candidateOnline ? 'badge-success' : 'badge-warning'}`}>
                        {candidateOnline ? '● Candidate Online' : '● Waiting for Candidate'}
                    </span>
                    <span className={`badge ${connected ? 'badge-info' : 'badge-danger'}`}>
                        {connected ? '● WS Connected' : '● WS Disconnected'}
                    </span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        Session: <strong>{sessionId}</strong>
                        {candidateName && candidateName !== 'Anonymous' && (
                            <> — <strong>{candidateName}</strong></>
                        )}
                    </span>
                </div>
            </div>

            {/* Body */}
            <div className="dashboard-body">
                {/* Left Column: Video + Stats */}
                <div className="dashboard-left">
                    {/* Live Feed */}
                    <div className="card live-feed-card">
                        <h3>
                            <span style={{ animation: candidateOnline ? 'pulse 1.5s infinite' : 'none', color: candidateOnline ? 'var(--danger)' : 'var(--text-muted)' }}>●</span>
                            Live Candidate Feed
                        </h3>
                        {latestFrame ? (
                            <img
                                src={latestFrame}
                                alt="Candidate webcam feed"
                                className="live-feed-video"
                                style={{ transform: 'scaleX(-1)' }}
                            />
                        ) : (
                            <div className="no-feed">
                                <div className="no-feed-icon">📹</div>
                                <p>Waiting for candidate to connect...</p>
                                <span className="badge badge-info" style={{ marginTop: '0.5rem' }}>
                                    Share the interview link with the candidate
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Stats Grid */}
                    <div className="stats-grid">
                        <div className="stat-item">
                            <div className="stat-value" style={{ color: 'var(--warning)' }}>{tabSwitches}</div>
                            <div className="stat-label">Tab Switches</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-value" style={{ color: 'var(--info)' }}>{gazeAlerts}</div>
                            <div className="stat-label">Gaze Alerts</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-value" style={{ color: 'var(--danger)' }}>{phoneAlerts}</div>
                            <div className="stat-label">Phone Detected</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-value" style={{ color: 'var(--danger)' }}>{faceAlerts}</div>
                            <div className="stat-label">Multi-Person</div>
                        </div>
                    </div>
                </div>

                {/* Right Column: Score + Timeline */}
                <div className="dashboard-right">
                    {/* Score Gauge */}
                    <div className="card score-card">
                        <h3>Suspicion Score</h3>
                        <ScoreGauge score={score} />
                    </div>

                    {/* Alert Timeline */}
                    <div className="card timeline-card">
                        <h3>
                            📋 Activity Timeline
                            <span className="badge badge-info" style={{ marginLeft: 'auto', fontSize: '0.65rem' }}>
                                {events.length} events
                            </span>
                        </h3>
                        <AlertTimeline events={events} icons={EVENT_ICONS} />
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DashboardPage;
