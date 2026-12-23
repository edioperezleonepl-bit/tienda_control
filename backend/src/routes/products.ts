import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, withTransaction } from '../db/pool.js';
import { sseHub } from '../events/sseHub.js';
import { getActiveUserId, HttpError } from '../middleware/errorHandler.js';
import { resolveUploadedImageUrl, uploadProductImage } from '../middleware/upload.js';

export const productsRouter = Router();

const optionalPositiveInt = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
  z.number().int().positive().optional()
);

const optionalNullablePrice = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
  z.number().min(0, 'El precio no puede ser negativo').nullable()
);

const createProductSchema = z.object({
  name: z.string().trim().min(1, 'El nombre del producto es obligatorio').max(140),
  category_id: optionalPositiveInt,
  current_price: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? 0 : Number(val)),
    z.number().min(0, 'El precio no puede ser negativo')
  ),
  box_price: optionalNullablePrice.optional(),
  box_label: z.string().trim().max(40).optional().nullable(),
  unit: z.string().trim().min(1).max(40).optional().default('unidad'),
  brand: z.string().trim().max(80).optional().nullable(),
});

const updateProductSchema = z.object({
  name: z.string().trim().min(1).max(140).optional(),
  category_id: optionalPositiveInt.nullable(),
  box_price: optionalNullablePrice.optional(),
  box_label: z.string().trim().max(40).optional().nullable(),
  unit: z.string().trim().min(1).max(40).optional(),
  brand: z.string().trim().max(80).optional().nullable(),
  image_adjusted: z.preprocess(
    (val) => (val === 'true' ? true : val === 'false' ? false : val),
    z.boolean().optional()
  ),
  active: z.preprocess(
    (val) => (val === 'true' ? true : val === 'false' ? false : val),
    z.boolean().optional()
  ),
});

const updatePriceSchema = z.object({
  new_price: z.coerce.number().min(0, 'El nuevo precio debe ser mayor o igual a 0').optional(),
  new_box_price: optionalNullablePrice.optional(),
  box_label: z.string().trim().max(40).optional().nullable(),
  reason: z.string().trim().max(160).optional().nullable(),
});

const PRODUCT_SELECT_SQL = `
  SELECT p.id, p.name, p.category_id, p.current_price::float8 AS current_price,
         p.box_price::float8 AS box_price, p.box_label,
         p.unit, p.brand, p.image_url, p.image_adjusted, p.active, p.updated_by, p.created_at, p.updated_at,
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

    const params: unknown[] = [];
    const conditions: string[] = ['p.active = TRUE'];

    if (categoryId && Number.isInteger(categoryId) && categoryId > 0) {
      params.push(categoryId);
      conditions.push(`p.category_id = $${params.length}`);
    }

    let orderBy = 'ORDER BY p.name ASC';
    if (q.length > 0) {
      params.push(q);
      const qParam = `$${params.length}`;
      conditions.push(
        `(p.search_text ILIKE '%' || lower(unaccent(${qParam})) || '%' OR similarity(p.search_text, lower(unaccent(${qParam}))) > 0.2)`
      );
      orderBy = `ORDER BY
        (p.search_text ILIKE lower(unaccent(${qParam})) || '%') DESC,
        similarity(p.search_text, lower(unaccent(${qParam}))) DESC,
        p.name ASC`;
    }

    params.push(limit);
    const limitParam = `$${params.length}`;

    const result = await pool.query(
      `${PRODUCT_SELECT_SQL}
       WHERE ${conditions.join(' AND ')}
       ${orderBy}
       LIMIT ${limitParam}`,
      params
    );

    res.json({ products: result.rows });
  } catch (err) {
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

    const historyResult = await pool.query(
      `SELECT ph.id, ph.product_id, ph.old_price::float8 AS old_price,
              ph.new_price::float8 AS new_price, ph.price_type, ph.reason, ph.changed_by,
              ph.changed_at, u.name AS changed_by_name
       FROM price_history ph
       LEFT JOIN users u ON u.id = ph.changed_by
       WHERE ph.product_id = $1
       ORDER BY ph.changed_at DESC
       LIMIT 20`,
      [id]
    );

    res.json({
      product: productResult.rows[0],
      price_history: historyResult.rows,
    });
  } catch (err) {
    next(err);
  }
});

productsRouter.get('/:id/price-history', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'ID de producto inválido');
    }

    const result = await pool.query(
      `SELECT ph.id, ph.product_id, ph.old_price::float8 AS old_price,
              ph.new_price::float8 AS new_price, ph.price_type, ph.reason, ph.changed_by,
              ph.changed_at, u.name AS changed_by_name
       FROM price_history ph
       LEFT JOIN users u ON u.id = ph.changed_by
       WHERE ph.product_id = $1
       ORDER BY ph.changed_at DESC
       LIMIT 30`,
      [id]
    );

    res.json({ price_history: result.rows });
  } catch (err) {
    next(err);
  }
});

productsRouter.post('/', uploadProductImage.single('image'), async (req, res, next) => {
  try {
    const data = createProductSchema.parse(req.body);
    const userId = getActiveUserId(req);
    const imageUrl = await resolveUploadedImageUrl(req.file);

    const boxPrice =
      data.box_price !== undefined && data.box_price !== null
        ? Math.round(data.box_price * 100) / 100
        : null;
    const boxLabel =
      boxPrice !== null ? data.box_label?.trim() || 'Caja' : null;

    const imageAdjusted = Boolean(req.file?.originalname.includes('_ajustado'));

    const inserted = await pool.query(
      `INSERT INTO products (name, category_id, current_price, box_price, box_label, unit, brand, image_url, image_adjusted, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        data.name,
        data.category_id ?? null,
        data.current_price,
        boxPrice,
        boxLabel,
        data.unit,
        data.brand ?? null,
        imageUrl,
        imageAdjusted,
        userId,
      ]
    );

    const full = await pool.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [
      inserted.rows[0].id,
    ]);

    const product = full.rows[0];
    sseHub.broadcast('product_updated', { action: 'created', product });
    res.status(201).json({ product });
  } catch (err) {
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

    const boxPriceProvided = data.box_price !== undefined;
    const roundedBoxPrice =
      data.box_price !== undefined && data.box_price !== null
        ? Math.round(data.box_price * 100) / 100
        : null;

    const nextImageAdjusted =
      data.image_adjusted !== undefined
        ? data.image_adjusted
        : req.file
        ? req.file.originalname.includes('_ajustado')
        : null;

    await pool.query(
      `UPDATE products
       SET name = COALESCE($1, name),
           category_id = CASE WHEN $2::boolean THEN $3 ELSE category_id END,
           box_price = CASE WHEN $4::boolean THEN $5 ELSE box_price END,
           box_label = CASE WHEN $6::boolean THEN $7 ELSE box_label END,
           unit = COALESCE($8, unit),
           brand = CASE WHEN $9::boolean THEN $10 ELSE brand END,
           image_url = COALESCE($11, image_url),
           image_adjusted = COALESCE($12, image_adjusted),
           active = COALESCE($13, active),
           updated_by = COALESCE($14, updated_by)
       WHERE id = $15`,
      [
        data.name ?? null,
        data.category_id !== undefined,
        data.category_id ?? null,
        boxPriceProvided,
        roundedBoxPrice,
        data.box_label !== undefined || (boxPriceProvided && roundedBoxPrice === null),
        roundedBoxPrice === null && boxPriceProvided ? null : data.box_label?.trim() || null,
        data.unit ?? null,
        data.brand !== undefined,
        data.brand ?? null,
        newImageUrl,
        nextImageAdjusted,
        data.active ?? null,
        userId,
        id,
      ]
    );

    const full = await pool.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [id]);
    const product = full.rows[0];
    sseHub.broadcast('product_updated', { action: 'updated', product });
    res.json({ product });
  } catch (err) {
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

    const result = await withTransaction(async (client) => {
      const currentRes = await client.query(
        `SELECT p.id, p.name, p.current_price::float8 AS current_price,
                p.box_price::float8 AS box_price, p.box_label
         FROM products p
         WHERE p.id = $1
         FOR UPDATE`,
        [id]
      );

      if (currentRes.rows.length === 0) {
        throw new HttpError(404, 'Producto no encontrado');
      }

      const currentRow = currentRes.rows[0];
      const oldUnitPrice = Number(currentRow.current_price);
      const oldBoxPrice = currentRow.box_price !== null ? Number(currentRow.box_price) : null;

      const nextUnitPrice =
        data.new_price !== undefined
          ? Math.round(data.new_price * 100) / 100
          : oldUnitPrice;
      const nextBoxPrice =
        data.new_box_price !== undefined
          ? data.new_box_price !== null
            ? Math.round(data.new_box_price * 100) / 100
            : null
          : oldBoxPrice;
      const nextBoxLabel =
        nextBoxPrice === null
          ? null
          : data.box_label?.trim() || currentRow.box_label || 'Caja';

      const unitChanged = Math.abs(oldUnitPrice - nextUnitPrice) >= 0.001;
      const boxChanged =
        (oldBoxPrice === null && nextBoxPrice !== null) ||
        (oldBoxPrice !== null && nextBoxPrice === null) ||
        (oldBoxPrice !== null && nextBoxPrice !== null && Math.abs(oldBoxPrice - nextBoxPrice) >= 0.001);
      const labelChanged = (currentRow.box_label ?? null) !== nextBoxLabel;

      if (!unitChanged && !boxChanged && !labelChanged) {
        const unchangedProduct = await client.query(
          `${PRODUCT_SELECT_SQL} WHERE p.id = $1`,
          [id]
        );
        return {
          changed: false,
          product: unchangedProduct.rows[0],
          priceHistory: null,
          notification: null,
        };
      }

      await client.query(
        `UPDATE products
         SET current_price = $1,
             box_price = $2,
             box_label = $3,
             updated_by = COALESCE($4, updated_by)
         WHERE id = $5`,
        [nextUnitPrice, nextBoxPrice, nextBoxLabel, userId, id]
      );

      let latestHistory = null;
      if (unitChanged) {
        const histRes = await client.query(
          `INSERT INTO price_history (product_id, old_price, new_price, price_type, reason, changed_by)
           VALUES ($1, $2, $3, 'unit', $4, $5)
           RETURNING id, product_id, old_price::float8 AS old_price,
                     new_price::float8 AS new_price, price_type, reason, changed_by, changed_at`,
          [id, oldUnitPrice, nextUnitPrice, data.reason ?? null, userId]
        );
        latestHistory = histRes.rows[0];
      }

      if (boxChanged && nextBoxPrice !== null) {
        const histBoxRes = await client.query(
          `INSERT INTO price_history (product_id, old_price, new_price, price_type, reason, changed_by)
           VALUES ($1, $2, $3, 'box', $4, $5)
           RETURNING id, product_id, old_price::float8 AS old_price,
                     new_price::float8 AS new_price, price_type, reason, changed_by, changed_at`,
          [id, oldBoxPrice ?? 0, nextBoxPrice, data.reason ?? null, userId]
        );
        if (!latestHistory) latestHistory = histBoxRes.rows[0];
      }

      let changedByName = 'Equipo';
      if (userId) {
        const userRes = await client.query('SELECT name FROM users WHERE id = $1', [userId]);
        if (userRes.rows.length > 0) {
          changedByName = userRes.rows[0].name;
        }
      }

      const sym = config.currencySymbol;
      const parts: string[] = [];
      if (unitChanged) {
        parts.push(`Unidad: ${sym}${oldUnitPrice.toFixed(2)} → ${sym}${nextUnitPrice.toFixed(2)}`);
      }
      if (boxChanged) {
        if (nextBoxPrice === null) {
          parts.push(`Caja: quitado (solo unidad)`);
        } else if (oldBoxPrice === null) {
          parts.push(`${nextBoxLabel}: ${sym}${nextBoxPrice.toFixed(2)}`);
        } else {
          parts.push(`${nextBoxLabel}: ${sym}${oldBoxPrice.toFixed(2)} → ${sym}${nextBoxPrice.toFixed(2)}`);
        }
      }

      let notification = null;
      if (parts.length > 0) {
        const reasonSuffix = data.reason ? ` (${data.reason})` : '';
        const title = `Precio actualizado: ${currentRow.name}`;
        const body = `${parts.join(' · ')}${reasonSuffix}`;

        const metaOld = unitChanged ? oldUnitPrice : oldBoxPrice ?? 0;
        const metaNew = unitChanged ? nextUnitPrice : nextBoxPrice ?? 0;
        const diff = Number((metaNew - metaOld).toFixed(2));
        const pct = metaOld > 0 ? Number((((metaNew - metaOld) / metaOld) * 100).toFixed(1)) : null;

        const notifRes = await client.query(
          `INSERT INTO notifications (type, product_id, price_history_id, title, body, metadata, created_by)
           VALUES ('price_changed', $1, $2, $3, $4, $5, $6)
           RETURNING id, type, product_id, price_history_id, title, body, metadata, created_by, created_at`,
          [
            id,
            latestHistory?.id ?? null,
            title,
            body,
            JSON.stringify({
              product_name: currentRow.name,
              old_price: unitChanged || boxChanged ? metaOld : undefined,
              new_price: unitChanged || boxChanged ? metaNew : undefined,
              only_box: !unitChanged && boxChanged,
              diff,
              percent_change: pct,
              changed_by_name: changedByName,
              reason: data.reason ?? null,
            }),
            userId,
          ]
        );
        notification = { ...notifRes.rows[0], created_by_name: changedByName };
      }

      const updatedProductRes = await client.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [id]);

      return {
        changed: true,
        product: updatedProductRes.rows[0],
        priceHistory: latestHistory ? { ...latestHistory, changed_by_name: changedByName } : null,
        notification,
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
  } catch (err) {
    next(err);
  }
});

productsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'ID de producto inválido');
    }

    const deleted = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
    if (deleted.rows.length === 0) {
      throw new HttpError(404, 'Producto no encontrado');
    }

    sseHub.broadcast('product_updated', { action: 'deleted', id });
    sseHub.broadcast('shortage_updated', { action: 'deleted', productId: id });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
