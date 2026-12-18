import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function getActiveUserId(req: Request): number | null {
  const headerVal = req.header('x-user-id');
  const queryVal = typeof req.query.user_id === 'string' ? req.query.user_id : undefined;
  const raw = headerVal ?? queryVal;
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Datos inválidos en la solicitud',
      details: err.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen supera el tamaño máximo permitido de 5 MB.'
        : `Error al subir la imagen: ${err.message}`;
    res.status(400).json({ error: message });
    return;
  }

  if (err instanceof Error && err.message.includes('Formato de imagen no válido')) {
    res.status(400).json({ error: err.message });
    return;
  }

  console.error('[api] Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
}
