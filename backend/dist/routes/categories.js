import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
export const categoriesRouter = Router();
const createCategorySchema = z.object({
    name: z.string().trim().min(1, 'El nombre es obligatorio').max(60),
    icon: z.string().trim().max(16).optional(),
    color: z.string().trim().max(20).optional(),
});
categoriesRouter.get('/', async (_req, res, next) => {
    try {
        const result = await pool.query(`SELECT c.id, c.name, c.icon, c.color, c.sort_order,
              COUNT(p.id) FILTER (WHERE p.active = TRUE)::int AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`);
        res.json({ categories: result.rows });
    }
    catch (err) {
        next(err);
    }
});
categoriesRouter.post('/', async (req, res, next) => {
    try {
        const data = createCategorySchema.parse(req.body);
        const result = await pool.query(`INSERT INTO categories (name, icon, color)
       VALUES ($1, COALESCE($2, '📦'), COALESCE($3, '#0F766E'))
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id, name, icon, color, sort_order`, [data.name, data.icon ?? null, data.color ?? null]);
        res.status(201).json({ category: result.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
