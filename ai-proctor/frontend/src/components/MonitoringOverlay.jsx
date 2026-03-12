import React from 'react';

/**
 * Monitoring status overlay shown on the candidate's webcam view.
 */
function MonitoringOverlay({ connected, webcamActive }) {
    return (
        <div className="monitoring-overlay">
            <div className={`monitoring-dot ${connected ? 'connected' : ''}`}></div>
            <span>
                {!webcamActive
                    ? 'Starting camera...'
                    : connected
                        ? 'Monitoring Active'
                        : 'Reconnecting...'}
            </span>
        </div>
    );
}

export default MonitoringOverlay;
