/**
 * Tab switching and window focus detection module.
 * Attaches browser event listeners and reports suspicious events.
 */

/**
 * Start monitoring for tab switches and focus changes.
 * @param {function} onEvent - Callback({event_type, description}) when a suspicious event occurs.
 * @returns {function} cleanup - Call to remove event listeners.
 */
export function startMonitoring(onEvent) {
    let tabSwitchCount = 0;
    let blurCount = 0;

    // Tab visibility change
    const handleVisibilityChange = () => {
        if (document.hidden) {
            tabSwitchCount++;
            onEvent({
                event_type: 'tab_switch',
                description: `Tab switch detected (count: ${tabSwitchCount})`,
            });
        }
    };

    // Window blur (focus lost)
    const handleBlur = () => {
        blurCount++;
        onEvent({
            event_type: 'window_blur',
            description: `Window lost focus (count: ${blurCount})`,
        });
    };

    // Attach listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);

    console.log('[Monitoring] Tab/focus monitoring started');

    // Return cleanup function
    return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('blur', handleBlur);
        console.log('[Monitoring] Tab/focus monitoring stopped');
    };
}
