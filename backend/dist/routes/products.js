import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, withTransaction } from '../db/pool.js';
import { sseHub } from '../events/sseHub.js';
import { getActiveUserId, HttpError } from '../middleware/errorHandler.js';
import { resolveUploadedImageUrl, uploadProductImage } from '../middleware/upload.js';
export const productsRouter = Router();
const optionalPositiveInt = z.preprocess((val) => (val === '' || val === null || val === undefined ? undefined : Number(val)), z.number().int().positive().optional());
const createProductSchema = z.object({
    name: z.string().trim().min(1, 'El nombre del producto es obligatorio').max(140),
    category_id: optionalPositiveInt,
    current_price: z.preprocess((val) => (val === '' || val === null || val === undefined ? 0 : Number(val)), z.number().min(0, 'El precio no puede ser negativo')),
    unit: z.string().trim().min(1).max(40).optional().default('unidad'),
    brand: z.string().trim().max(80).optional().nullable(),
});
const updateProductSchema = z.object({
    name: z.string().trim().min(1).max(140).optional(),
    category_id: optionalPositiveInt.nullable(),
    unit: z.string().trim().min(1).max(40).optional(),
    brand: z.string().trim().max(80).optional().nullable(),
    active: z.preprocess((val) => (val === 'true' ? true : val === 'false' ? false : val), z.boolean().optional()),
});
const updatePriceSchema = z.object({
    new_price: z.coerce.number().min(0, 'El nuevo precio debe ser mayor o igual a 0'),
    reason: z.string().trim().max(160).optional().nullable(),
});
const PRODUCT_SELECT_SQL = `
  SELECT p.id, p.name, p.category_id, p.current_price::float8 AS current_price,
         p.unit, p.brand, p.image_url, p.active, p.updated_by, p.created_at, p.updated_at,
         c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
         u.name AS updated_by_name
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.updated_by
`;
productsRouter.get('/', async (req, res, next) => {
    try {
        const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        const categoryId = req.query.category_id ? Number(req.query.category_id) : null;
        const limit = Math.min(Number(req.query.limit ?? 80) || 80, 200);
        const params = [];
        const conditions = ['p.active = TRUE'];
        if (categoryId && Number.isInteger(categoryId) && categoryId > 0) {
            params.push(categoryId);
            conditions.push(`p.category_id = $${params.length}`);
        }
        let orderBy = 'ORDER BY p.name ASC';
        if (q.length > 0) {
            params.push(q);
            const qParam = `$${params.length}`;
            conditions.push(`(p.search_text ILIKE '%' || lower(unaccent(${qParam})) || '%' OR similarity(p.search_text, lower(unaccent(${qParam}))) > 0.2)`);
            orderBy = `ORDER BY
        (p.search_text ILIKE lower(unaccent(${qParam})) || '%') DESC,
        similarity(p.search_text, lower(unaccent(${qParam}))) DESC,
        p.name ASC`;
        }
        params.push(limit);
        const limitParam = `$${params.length}`;
        const result = await pool.query(`${PRODUCT_SELECT_SQL}
       WHERE ${conditions.join(' AND ')}
       ${orderBy}
       LIMIT ${limitParam}`, params);
        res.json({ products: result.rows });
    }
    catch (err) {
        next(err);
    }
});
productsRouter.get('/:id', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw new HttpError(400, 'ID de producto inválido');
        }
        const productResult = await pool.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [id]);
        if (productResult.rows.length === 0) {
            throw new HttpError(404, 'Producto no encontrado');
        }
        const historyResult = await pool.query(`SELECT ph.id, ph.product_id, ph.old_price::float8 AS old_price,
              ph.new_price::float8 AS new_price, ph.reason, ph.changed_by,
              ph.changed_at, u.name AS changed_by_name
       FROM price_history ph
       LEFT JOIN users u ON u.id = ph.changed_by
       WHERE ph.product_id = $1
       ORDER BY ph.changed_at DESC
       LIMIT 20`, [id]);
        res.json({
            product: productResult.rows[0],
            price_history: historyResult.rows,
        });
    }
    catch (err) {
        next(err);
    }
});
productsRouter.get('/:id/price-history', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw new HttpError(400, 'ID de producto inválido');
        }
        const result = await pool.query(`SELECT ph.id, ph.product_id, ph.old_price::float8 AS old_price,
              ph.new_price::float8 AS new_price, ph.reason, ph.changed_by,
              ph.changed_at, u.name AS changed_by_name
       FROM price_history ph
       LEFT JOIN users u ON u.id = ph.changed_by
       WHERE ph.product_id = $1
       ORDER BY ph.changed_at DESC
       LIMIT 30`, [id]);
        res.json({ price_history: result.rows });
    }
    catch (err) {
        next(err);
    }
});
productsRouter.post('/', uploadProductImage.single('image'), async (req, res, next) => {
    try {
        const data = createProductSchema.parse(req.body);
        const userId = getActiveUserId(req);
        const imageUrl = await resolveUploadedImageUrl(req.file);
        const inserted = await pool.query(`INSERT INTO products (name, category_id, current_price, unit, brand, image_url, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`, [
            data.name,
            data.category_id ?? null,
            data.current_price,
            data.unit,
            data.brand ?? null,
            imageUrl,
            userId,
        ]);
        const full = await pool.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [
            inserted.rows[0].id,
        ]);
        const product = full.rows[0];
        sseHub.broadcast('product_updated', { action: 'created', product });
        res.status(201).json({ product });
    }
    catch (err) {
        next(err);
    }
});
productsRouter.put('/:id', uploadProductImage.single('image'), async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw new HttpError(400, 'ID de producto inválido');
        }
        const data = updateProductSchema.parse(req.body);
        const userId = getActiveUserId(req);
        const newImageUrl = await resolveUploadedImageUrl(req.file);
        const existing = await pool.query('SELECT id, image_url FROM products WHERE id = $1', [id]);
        if (existing.rows.length === 0) {
            throw new HttpError(404, 'Producto no encontrado');
        }
        await pool.query(`UPDATE products
       SET name = COALESCE($1, name),
           category_id = CASE WHEN $2::boolean THEN $3 ELSE category_id END,
           unit = COALESCE($4, unit),
           brand = CASE WHEN $5::boolean THEN $6 ELSE brand END,
           image_url = COALESCE($7, image_url),
           active = COALESCE($8, active),
           updated_by = COALESCE($9, updated_by)
       WHERE id = $10`, [
            data.name ?? null,
            data.category_id !== undefined,
            data.category_id ?? null,
            data.unit ?? null,
            data.brand !== undefined,
            data.brand ?? null,
            newImageUrl,
            data.active ?? null,
            userId,
            id,
        ]);
        const full = await pool.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [id]);
        const product = full.rows[0];
        sseHub.broadcast('product_updated', { action: 'updated', product });
        res.json({ product });
    }
    catch (err) {
        next(err);
    }
});
productsRouter.patch('/:id/price', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            throw new HttpError(400, 'ID de producto inválido');
        }
        const data = updatePriceSchema.parse(req.body);
        const userId = getActiveUserId(req);
        const newPriceRounded = Math.round(data.new_price * 100) / 100;
        const result = await withTransaction(async (client) => {
            const currentRes = await client.query(`SELECT p.id, p.name, p.current_price::float8 AS current_price
         FROM products p
         WHERE p.id = $1
         FOR UPDATE`, [id]);
            if (currentRes.rows.length === 0) {
                throw new HttpError(404, 'Producto no encontrado');
            }
            const currentRow = currentRes.rows[0];
            const oldPrice = Number(currentRow.current_price);
            if (Math.abs(oldPrice - newPriceRounded) < 0.001) {
                const unchangedProduct = await client.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [id]);
                return {
                    changed: false,
                    product: unchangedProduct.rows[0],
                    priceHistory: null,
                    notification: null,
                };
            }
            await client.query(`UPDATE products
         SET current_price = $1,
             updated_by = COALESCE($2, updated_by)
         WHERE id = $3`, [newPriceRounded, userId, id]);
            const histRes = await client.query(`INSERT INTO price_history (product_id, old_price, new_price, reason, changed_by)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, product_id, old_price::float8 AS old_price,
                   new_price::float8 AS new_price, reason, changed_by, changed_at`, [id, oldPrice, newPriceRounded, data.reason ?? null, userId]);
            const priceHistory = histRes.rows[0];
            let changedByName = 'Equipo';
            if (userId) {
                const userRes = await client.query('SELECT name FROM users WHERE id = $1', [userId]);
                if (userRes.rows.length > 0) {
                    changedByName = userRes.rows[0].name;
                }
            }
            const sym = config.currencySymbol;
            const reasonSuffix = data.reason ? ` (${data.reason})` : '';
            const title = `Precio actualizado: ${currentRow.name}`;
            const body = `Cambió de ${sym}${oldPrice.toFixed(2)} a ${sym}${newPriceRounded.toFixed(2)}${reasonSuffix}`;
            const diff = Number((newPriceRounded - oldPrice).toFixed(2));
            const pct = oldPrice > 0 ? Number((((newPriceRounded - oldPrice) / oldPrice) * 100).toFixed(1)) : null;
            const notifRes = await client.query(`INSERT INTO notifications (type, product_id, price_history_id, title, body, metadata, created_by)
         VALUES ('price_changed', $1, $2, $3, $4, $5, $6)
         RETURNING id, type, product_id, price_history_id, title, body, metadata, created_by, created_at`, [
                id,
                priceHistory.id,
                title,
                body,
                JSON.stringify({
                    product_name: currentRow.name,
                    old_price: oldPrice,
                    new_price: newPriceRounded,
                    diff,
                    percent_change: pct,
                    changed_by_name: changedByName,
                    reason: data.reason ?? null,
                }),
                userId,
            ]);
            const updatedProductRes = await client.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [id]);
            return {
                changed: true,
                product: updatedProductRes.rows[0],
                priceHistory: { ...priceHistory, changed_by_name: changedByName },
                notification: { ...notifRes.rows[0], created_by_name: changedByName },
            };
        });
        if (result.changed && result.notification) {
            sseHub.broadcast('price_changed', {
                product: result.product,
                price_history: result.priceHistory,
                notification: result.notification,
            });
        }
        res.json(result);
    }
    catch (err) {
        next(err);
    }
});
