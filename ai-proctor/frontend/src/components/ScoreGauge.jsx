import React from 'react';

/**
 * Circular score gauge component.
 * Displays the suspicion score as a circular progress indicator.
 */
function ScoreGauge({ score = 0, maxScore = 500 }) {
    const radius = 72;
    const circumference = 2 * Math.PI * radius;
    const progress = Math.min(score / maxScore, 1);
    const offset = circumference * (1 - progress);

    // Dynamic color based on score
    let colorClass = 'score-low';
    let strokeColor = 'var(--success)';
    if (score >= 200) {
        colorClass = 'score-high';
        strokeColor = 'var(--danger)';
    } else if (score >= 80) {
        colorClass = 'score-medium';
        strokeColor = 'var(--warning)';
    }

    // Risk label
    let riskLabel = 'Low Risk';
    if (score >= 200) riskLabel = 'High Risk';
    else if (score >= 80) riskLabel = 'Medium Risk';

    return (
        <div className="score-gauge">
            <svg width="180" height="180" viewBox="0 0 180 180">
                <circle
                    className="score-gauge-bg"
                    cx="90"
                    cy="90"
                    r={radius}
                />
                <circle
                    className="score-gauge-fill"
                    cx="90"
                    cy="90"
                    r={radius}
                    stroke={strokeColor}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                />
            </svg>
            <div className="score-value">
                <div className={`score-number ${colorClass}`}>{score}</div>
                <div className="score-label">{riskLabel}</div>
            </div>
        </div>
    );
}

export default ScoreGauge;
