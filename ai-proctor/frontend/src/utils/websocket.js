/**
 * WebSocket helper with auto-reconnect.
 */

export class ProctorWebSocket {
    constructor(url, { onMessage, onOpen, onClose, onError, reconnect = true } = {}) {
        this.url = url;
        this.onMessage = onMessage;
        this.onOpen = onOpen;
        this.onClose = onClose;
        this.onError = onError;
        this.reconnect = reconnect;
        this.ws = null;
        this.isClosedManually = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 2000;

        this.connect();
    }

    connect() {
        // Build the full WebSocket URL
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        const fullUrl = `${protocol}//${host}${this.url}`;

        console.log(`[WS] Connecting to ${fullUrl}`);
        this.ws = new WebSocket(fullUrl);

        this.ws.onopen = () => {
            console.log('[WS] Connected');
            this.reconnectAttempts = 0;
            this.onOpen?.();
        };

        this.ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.onMessage?.(data);
            } catch (e) {
                console.warn('[WS] Failed to parse message:', e);
            }
        };

        this.ws.onclose = (event) => {
            console.log(`[WS] Disconnected (code: ${event.code})`);
            this.onClose?.(event);

            if (!this.isClosedManually && this.reconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
                this.reconnectAttempts++;
                console.log(`[WS] Reconnecting (attempt ${this.reconnectAttempts})...`);
                setTimeout(() => this.connect(), this.reconnectDelay);
            }
        };

        this.ws.onerror = (error) => {
            if (this.isClosedManually) return;
            console.error('[WS] Error:', error);
            this.onError?.(error);
        };
    }

    send(data) {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(typeof data === 'string' ? data : JSON.stringify(data));
        }
    }

    close() {
        this.isClosedManually = true;
        this.ws?.close();
    }

    get isConnected() {
        return this.ws?.readyState === WebSocket.OPEN;
    }
}
