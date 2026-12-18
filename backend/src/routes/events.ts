import { Router } from 'express';
import { sseHub } from '../events/sseHub.js';

export const eventsRouter = Router();

eventsRouter.get('/stream', (req, res) => {
  sseHub.addClient(req, res);
});
