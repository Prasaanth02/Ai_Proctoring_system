import React, { useEffect, useRef } from 'react';

const DEFAULT_ICONS = {
    tab_switch: '🔄',
    window_blur: '👁️',
    looking_away: '👀',
    phone_detected: '📱',
    multiple_faces: '👥',
    status: 'ℹ️',
};

/**
 * Activity timeline component for the interviewer dashboard.
 * Displays a scrollable list of real-time alerts.
 */
function AlertTimeline({ events = [], icons = DEFAULT_ICONS }) {
    const listRef = useRef(null);

    // Auto-scroll to bottom when new events arrive
    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [events.length]);

    if (events.length === 0) {
        return (
            <div className="timeline-empty">
                <div className="timeline-empty-icon">📋</div>
                <p>No activity detected yet</p>
                <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                    Alerts will appear here in real-time
                </p>
            </div>
        );
    }

    const formatTime = (timestamp) => {
        try {
            const date = new Date(timestamp);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        } catch {
            return '';
        }
    };

    const getBadgeClass = (eventType) => {
        switch (eventType) {
            case 'phone_detected':
            case 'multiple_faces':
                return 'badge-danger';
            case 'tab_switch':
            case 'window_blur':
                return 'badge-warning';
            case 'looking_away':
                return 'badge-info';
            default:
                return 'badge-info';
        }
    };

    return (
        <div className="timeline-list" ref={listRef}>
            {events.map((event, idx) => (
                <div key={idx} className="timeline-item">
                    <div className={`timeline-icon ${event.event_type}`}>
                        {icons[event.event_type] || '⚡'}
                    </div>
                    <div className="timeline-content">
                        <div className="timeline-desc">{event.description}</div>
                        <div className="timeline-meta">
                            <span>{formatTime(event.timestamp)}</span>
                            {event.score_delta > 0 && (
                                <span className={`badge ${getBadgeClass(event.event_type)}`}>
                                    +{event.score_delta}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

export default AlertTimeline;
