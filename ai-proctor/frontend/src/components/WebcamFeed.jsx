import React, { useRef, useEffect } from 'react';

/**
 * Webcam feed component that captures video from the user's camera.
 * Used on the candidate page.
 */
function WebcamFeed({ onFrame, frameInterval = 500, mirror = true }) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);

    useEffect(() => {
        let interval;

        const startCamera = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 640, height: 480, facingMode: 'user' },
                    audio: false,
                });
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }

                // Start capturing frames
                if (onFrame) {
                    interval = setInterval(() => {
                        if (!videoRef.current || !canvasRef.current) return;
                        const canvas = canvasRef.current;
                        const ctx = canvas.getContext('2d');
                        canvas.width = 320;
                        canvas.height = 240;
                        ctx.drawImage(videoRef.current, 0, 0, 320, 240);
                        const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
                        onFrame(dataUrl);
                    }, frameInterval);
                }
            } catch (err) {
                console.error('Failed to access webcam:', err);
            }
        };

        startCamera();

        return () => {
            if (interval) clearInterval(interval);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
            }
        };
    }, [onFrame, frameInterval]);

    return (
        <div className="webcam-container">
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ transform: mirror ? 'scaleX(-1)' : 'none' }}
            />
            <canvas ref={canvasRef} />
        </div>
    );
}

export default WebcamFeed;
