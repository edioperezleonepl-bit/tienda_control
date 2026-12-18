import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { getActiveUserId, HttpError } from '../middleware/errorHandler.js';
export const notificationsRouter = Router();
const markReadSchema = z.object({
    notification_id: z.coerce.number().int().positive().optional(),
    all: z.boolean().optional(),
    user_id: z.coerce.number().int().positive().optional(),
});
notificationsRouter.get('/', async (req, res, next) => {
    try {
        const userId = getActiveUserId(req);
        const limit = Math.min(Number(req.query.limit ?? 50) || 50, 100);
        const result = await pool.query(`SELECT n.id, n.type, n.product_id, n.price_history_id, n.title, n.body,
              n.metadata, n.created_by, n.created_at,
              u.name AS created_by_name,
              p.image_url AS product_image_url,
              p.current_price::float8 AS current_price,
              CASE WHEN nr.user_id IS NOT NULL THEN TRUE ELSE FALSE END AS is_read
       FROM notifications n
       LEFT JOIN users u ON u.id = n.created_by
       LEFT JOIN products p ON p.id = n.product_id
       LEFT JOIN notification_reads nr
         ON nr.notification_id = n.id AND nr.user_id = $1
       ORDER BY n.created_at DESC
       LIMIT $2`, [userId, limit]);
        const unreadCount = userId
            ? result.rows.filter((r) => !r.is_read).length
            : result.rows.length;
        res.json({
            notifications: result.rows,
            unread_count: unreadCount,
        });
    }
    catch (err) {
        next(err);
    }
});
notificationsRouter.post('/read', async (req, res, next) => {
    try {
        const data = markReadSchema.parse(req.body);
        const userId = data.user_id ?? getActiveUserId(req);
        if (!userId) {
            throw new HttpError(400, 'Se requiere user_id o header X-User-Id para marcar lecturas');
        }
        if (data.all) {
            await pool.query(`INSERT INTO notification_reads (notification_id, user_id)
         SELECT n.id, $1
         FROM notifications n
         ON CONFLICT (notification_id, user_id) DO NOTHING`, [userId]);
            res.json({ ok: true, marked: 'all' });
            return;
        }
        if (!data.notification_id) {
            throw new HttpError(400, 'Indica notification_id o all: true');
        }
        await pool.query(`INSERT INTO notification_reads (notification_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (notification_id, user_id) DO NOTHING`, [data.notification_id, userId]);
        res.json({ ok: true, notification_id: data.notification_id });
    }
    catch (err) {
        next(err);
    }
});
