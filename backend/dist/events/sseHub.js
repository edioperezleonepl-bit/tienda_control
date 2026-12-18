/**
 * Hub ligero de Server-Sent Events (SSE) para sincronizar en tiempo real
 * cambios de precios y faltantes entre mostrador y móviles conectados.
 */
class SseHub {
    clients = new Map();
    nextId = 1;
    heartbeatTimer;
    constructor() {
        this.heartbeatTimer = setInterval(() => {
            for (const [id, client] of this.clients.entries()) {
                try {
                    client.res.write(': ping\n\n');
                }
                catch {
                    this.clients.delete(id);
                }
            }
        }, 25000);
        this.heartbeatTimer.unref();
    }
    addClient(req, res) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders?.();
        const id = this.nextId++;
        const userIdRaw = req.query.user_id ?? req.header('x-user-id');
        const userId = userIdRaw ? Number(userIdRaw) : undefined;
        this.clients.set(id, { id, res, userId });
        this.sendToClient(res, 'connected', {
            clientId: id,
            connectedAt: new Date().toISOString(),
        });
        req.on('close', () => {
            this.clients.delete(id);
        });
    }
    broadcast(event, payload) {
        for (const [id, client] of this.clients.entries()) {
            try {
                this.sendToClient(client.res, event, payload);
            }
            catch {
                this.clients.delete(id);
            }
        }
    }
    getClientCount() {
        return this.clients.size;
    }
    sendToClient(res, event, payload) {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
}
export const sseHub = new SseHub();
