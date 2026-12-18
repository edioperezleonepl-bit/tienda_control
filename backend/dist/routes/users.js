import { Router } from 'express';
import { pool } from '../db/pool.js';
export const usersRouter = Router();
usersRouter.get('/', async (_req, res, next) => {
    try {
        const result = await pool.query(`SELECT id, name, role, active, created_at
       FROM users
       WHERE active = TRUE
       ORDER BY id ASC`);
        res.json({ users: result.rows });
    }
    catch (err) {
        next(err);
    }
});
