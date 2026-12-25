import type { Request, Response } from 'express';

export type SseEventType =
  | 'connected'
  | 'price_changed'
  | 'shortage_updated'
  | 'product_updated'
  | 'fiado_updated';

interface SseClient {
  id: number;
  res: Response;
  userId?: number;
}

/**
 * Hub ligero de Server-Sent Events (SSE) para sincronizar en tiempo real
 * cambios de precios y faltantes entre mostrador y móviles conectados.
 */
class SseHub {
  private clients = new Map<number, SseClient>();
  private nextId = 1;
  private heartbeatTimer: NodeJS.Timeout;

  constructor() {
    this.heartbeatTimer = setInterval(() => {
      for (const [id, client] of this.clients.entries()) {
        try {
          client.res.write(': ping\n\n');
        } catch {
          this.clients.delete(id);
        }
      }
    }, 25000);
    this.heartbeatTimer.unref();
  }

  addClient(req: Request, res: Response): void {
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

  broadcast(event: SseEventType, payload: unknown): void {
    for (const [id, client] of this.clients.entries()) {
      try {
        this.sendToClient(client.res, event, payload);
      } catch {
        this.clients.delete(id);
      }
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }

  private sendToClient(res: Response, event: string, payload: unknown): void {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

export const sseHub = new SseHub();
