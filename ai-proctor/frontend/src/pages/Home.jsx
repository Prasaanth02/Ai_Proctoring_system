import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function Home() {
    const navigate = useNavigate();
    const [candidateName, setCandidateName] = useState('');
    const [joinSessionId, setJoinSessionId] = useState('');
    const [createdSession, setCreatedSession] = useState(null);
    const [loading, setLoading] = useState(false);

    const createSession = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ candidate_name: candidateName || 'Anonymous' }),
            });
            const data = await res.json();
            setCreatedSession(data);
        } catch (err) {
            alert('Failed to create session. Is the backend running?');
        }
        setLoading(false);
    };

    const joinSession = () => {
        const id = joinSessionId.trim();
        if (id) {
            navigate(`/interview/${id}`);
        }
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text);
    };

    const baseUrl = window.location.origin;

    return (
        <div className="home-page">
            <div className="home-logo">🛡️</div>
            <h1 className="home-title">AI Interview Proctor</h1>
            <p className="home-subtitle">
                AI-powered interview integrity monitoring system. Detect suspicious activities in real-time during online interviews.
            </p>

            <div className="home-cards">
                {/* Create Session Card */}
                <div className="card home-card animate-fadeIn">
                    <div className="home-card-icon">🎥</div>
                    <h2>Create Session</h2>
                    <p>Start a new interview session and get shareable links for the candidate and dashboard.</p>

                    <input
                        className="input"
                        type="text"
                        placeholder="Candidate name (optional)"
                        value={candidateName}
                        onChange={(e) => setCandidateName(e.target.value)}
                    />
                    <button
                        className="btn btn-primary"
                        onClick={createSession}
                        disabled={loading}
                        style={{ width: '100%' }}
                    >
                        {loading ? '⏳ Creating...' : '✨ Create Session'}
                    </button>

                    {createdSession && (
                        <div className="session-link-box">
                            <h3>🔗 Session Created!</h3>

                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                                Session ID: <strong style={{ color: 'var(--accent-secondary)' }}>{createdSession.session_id}</strong>
                            </p>

                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Candidate Link:</p>
                            <div className="session-link">
                                <code>{baseUrl}/interview/{createdSession.session_id}</code>
                                <button className="copy-btn" onClick={() => copyToClipboard(`${baseUrl}/interview/${createdSession.session_id}`)}>
                                    📋
                                </button>
                            </div>

                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem', marginTop: '0.5rem' }}>Dashboard Link:</p>
                            <div className="session-link">
                                <code>{baseUrl}/dashboard/{createdSession.session_id}</code>
                                <button className="copy-btn" onClick={() => copyToClipboard(`${baseUrl}/dashboard/${createdSession.session_id}`)}>
                                    📋
                                </button>
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                                <button
                                    className="btn btn-secondary"
                                    style={{ flex: 1, fontSize: '0.85rem' }}
                                    onClick={() => window.open(`/dashboard/${createdSession.session_id}`, '_blank')}
                                >
                                    📊 Open Dashboard
                                </button>
                                <button
                                    className="btn btn-primary"
                                    style={{ flex: 1, fontSize: '0.85rem' }}
                                    onClick={() => navigate(`/interview/${createdSession.session_id}`)}
                                >
                                    🎤 Join as Candidate
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Join Session Card */}
                <div className="card home-card animate-fadeIn" style={{ animationDelay: '0.15s' }}>
                    <div className="home-card-icon">🔗</div>
                    <h2>Join Session</h2>
                    <p>Enter a session ID to join an existing interview as a candidate, or open the dashboard.</p>

                    <input
                        className="input"
                        type="text"
                        placeholder="Enter session ID"
                        value={joinSessionId}
                        onChange={(e) => setJoinSessionId(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && joinSession()}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <button
                            className="btn btn-primary"
                            style={{ flex: 1 }}
                            onClick={joinSession}
                            disabled={!joinSessionId.trim()}
                        >
                            🎤 Join Interview
                        </button>
                        <button
                            className="btn btn-secondary"
                            style={{ flex: 1 }}
                            onClick={() => joinSessionId.trim() && navigate(`/dashboard/${joinSessionId.trim()}`)}
                            disabled={!joinSessionId.trim()}
                        >
                            📊 Dashboard
                        </button>
                    </div>
                </div>
            </div>

            <p style={{ marginTop: '3rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                🔒 All processing happens locally. No data leaves your machine.
            </p>
        </div>
    );
}

export default Home;
