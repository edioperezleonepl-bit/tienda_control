import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { sseHub } from './events/sseHub.js';
import { errorHandler } from './middleware/errorHandler.js';
import { categoriesRouter } from './routes/categories.js';
import { eventsRouter } from './routes/events.js';
import { fiadosRouter } from './routes/fiados.js';
import { notificationsRouter } from './routes/notifications.js';
import { productsRouter } from './routes/products.js';
import { shortagesRouter } from './routes/shortages.js';
import { usersRouter } from './routes/users.js';

export function createApp() {
  const app = express();

  const corsOrigins =
    config.corsOrigin === '*'
      ? true
      : config.corsOrigin.split(',').map((o) => o.trim());

  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Servir imágenes subidas
  app.use('/uploads', express.static(config.uploadsDir));

  // Ping ligero sin consultar PostgreSQL (ideal para mantener despierto Render Free sin gastar horas de Neon)
  app.get('/api/ping', (_req, res) => {
    res.json({ ok: true });
  });

  // Healthcheck
  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({
        ok: true,
        storeName: config.storeName,
        currencySymbol: config.currencySymbol,
        sseClients: sseHub.getClientCount(),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        error: 'Sin conexión con PostgreSQL',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.use('/api/users', usersRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/shortages', shortagesRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/fiados', fiadosRouter);
  app.use('/api/events', eventsRouter);

  // Servir frontend React compilado en producción / Wi-Fi local (un solo servidor)
  const frontendIndex = path.join(config.frontendDistDir, 'index.html');
  if (fs.existsSync(frontendIndex)) {
    app.use(express.static(config.frontendDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next();
        return;
      }
      res.sendFile(frontendIndex);
    });
  }

  app.use(errorHandler);

  return app;
}
