import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ProctorWebSocket } from '../utils/websocket.js';
import { startMonitoring } from '../utils/monitoring.js';

const FRAME_INTERVAL_MS = 500; // ~2 fps

function CandidatePage() {
    const { sessionId } = useParams();
    const navigate = useNavigate();
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const wsRef = useRef(null);
    const streamRef = useRef(null);
    const frameIntervalRef = useRef(null);
    const monitoringCleanupRef = useRef(null);

    const [connected, setConnected] = useState(false);
    const [webcamActive, setWebcamActive] = useState(false);
    const [localAlerts, setLocalAlerts] = useState([]);
    const [error, setError] = useState(null);

    // Add local alert
    const addAlert = useCallback((msg) => {
        setLocalAlerts((prev) => [...prev.slice(-9), { msg, time: new Date().toLocaleTimeString() }]);
    }, []);

    // Initialize webcam
    const initWebcam = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 640, height: 480, facingMode: 'user' },
                audio: false,
            });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
            setWebcamActive(true);
            console.log('[Webcam] Camera activated');
        } catch (err) {
            console.error('[Webcam] Failed to access camera:', err);
            setError('Camera access denied. Please allow camera access and reload.');
        }
    }, []);

    // Capture and send frame
    const captureFrame = useCallback(() => {
        if (!videoRef.current || !canvasRef.current || !wsRef.current?.isConnected) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        canvas.width = 320;  // Downscale for network efficiency
        canvas.height = 240;
        ctx.drawImage(video, 0, 0, 320, 240);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        wsRef.current.send({
            type: 'frame',
            data: dataUrl,
        });
    }, []);

    useEffect(() => {
        // 1. Connect WebSocket
        wsRef.current = new ProctorWebSocket(`/ws/candidate/${sessionId}`, {
            onOpen: () => {
                setConnected(true);
                addAlert('Connected to proctoring server');
            },
            onClose: () => {
                setConnected(false);
                addAlert('Disconnected from server');
            },
            onError: (err) => {
                console.error("WS True Error:", err);
                // Instead of a generic message, append the error
                setError(`Failed to connect. Is the backend running? Detail: ${err?.message || err?.type || 'Unknown'}`);
            },
        });

        // 2. Initialize webcam
        initWebcam();

        // 3. Start monitoring (tab switch + focus)
        monitoringCleanupRef.current = startMonitoring((event) => {
            // Send event to backend
            wsRef.current?.send({
                type: 'event',
                ...event,
            });
            addAlert(`⚠️ ${event.description}`);
        });

        // 4. Start frame capture loop
        frameIntervalRef.current = setInterval(captureFrame, FRAME_INTERVAL_MS);

        // Cleanup
        return () => {
            wsRef.current?.close();
            monitoringCleanupRef.current?.();
            if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
            }
        };
    }, [sessionId, initWebcam, captureFrame, addAlert]);

    return (
        <div className="candidate-page">
            {/* Header */}
            <div className="candidate-header">
                <h2>
                    🛡️ AI Interview Proctor
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className={`badge ${connected ? 'badge-success' : 'badge-danger'}`}>
                        {connected ? '● Connected' : '● Disconnected'}
                    </span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        Session: <strong>{sessionId}</strong>
                    </span>
                </div>
            </div>

            {/* Body */}
            <div className="candidate-body">
                <div className="candidate-content">
                    {error ? (
                        <div className="card" style={{ borderColor: 'var(--danger)', maxWidth: '500px', margin: '0 auto' }}>
                            <h2 style={{ color: 'var(--danger)', marginBottom: '1rem' }}>⚠️ Error</h2>
                            <p>{error}</p>
                            <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => window.location.reload()}>
                                Retry
                            </button>
                        </div>
                    ) : (
                        <>
                            <h1>Interview Session</h1>
                            <p>Your webcam is being monitored. Please stay on this page and keep your focus on the screen.</p>

                            {/* Webcam self-view */}
                            <div className="webcam-container">
                                <div className="monitoring-overlay">
                                    <div className={`monitoring-dot ${connected ? 'connected' : ''}`}></div>
                                    <span>{webcamActive ? 'Monitoring Active' : 'Starting...'}</span>
                                </div>
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    style={{ transform: 'scaleX(-1)' }}
                                />
                                <canvas ref={canvasRef} />
                            </div>

                            {/* Local alerts feed */}
                            {localAlerts.length > 0 && (
                                <div className="warnings-list">
                                    <h3>Recent Activity</h3>
                                    {localAlerts.slice().reverse().map((alert, idx) => (
                                        <div key={idx} className="warning-item">
                                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', minWidth: '70px' }}>
                                                {alert.time}
                                            </span>
                                            <span>{alert.msg}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div style={{ marginTop: '2rem' }}>
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                    ⚠️ Switching tabs, losing window focus, looking away, or having a phone visible will be flagged.
                                </p>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default CandidatePage;
