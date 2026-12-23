import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, withTransaction } from '../db/pool.js';
import { sseHub } from '../events/sseHub.js';
import { getActiveUserId, HttpError } from '../middleware/errorHandler.js';
import { resolveUploadedImageUrl, uploadProductImage } from '../middleware/upload.js';
import { formatShortagesForWhatsApp, type ShortageUrgency } from '../utils/whatsappFormatter.js';

export const shortagesRouter = Router();

const statusEnum = z.enum(['pendiente', 'pedido', 'resuelto']);
const urgencyEnum = z.enum(['normal', 'alta', 'urgente']);

const createShortageSchema = z
  .object({
    product_id: z.coerce.number().int().positive().optional(),
    new_product: z
      .object({
        name: z.string().trim().min(1).max(140),
        category_id: z.coerce.number().int().positive().optional().nullable(),
        current_price: z.coerce.number().min(0).optional().default(0),
        box_price: z.preprocess(
          (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
          z.number().min(0).nullable().optional()
        ),
        box_label: z.string().trim().max(40).optional().nullable(),
        unit: z.string().trim().min(1).max(40).optional().default('unidad'),
        brand: z.string().trim().max(80).optional().nullable(),
      })
      .optional(),
    urgency: urgencyEnum.optional().default('normal'),
    suggested_qty: z.string().trim().max(40).optional().nullable(),
    note: z.string().trim().max(240).optional().nullable(),
  })
  .refine((val) => val.product_id || val.new_product, {
    message: 'Debes indicar un product_id existente o los datos de new_product',
  });

const patchShortageSchema = z.object({
  status: statusEnum.optional(),
  urgency: urgencyEnum.optional(),
  suggested_qty: z.string().trim().max(40).optional().nullable(),
  note: z.string().trim().max(240).optional().nullable(),
});

const SHORTAGE_SELECT_SQL = `
  SELECT s.id, s.product_id, s.status, s.urgency, s.suggested_qty, s.note,
         s.reported_by, s.updated_by, s.created_at, s.ordered_at, s.resolved_at, s.updated_at,
         p.name AS product_name, p.current_price::float8 AS current_price,
         p.unit AS product_unit, p.brand AS product_brand, p.image_url AS product_image_url,
         c.id AS category_id, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
         ur.name AS reported_by_name, uu.name AS updated_by_name
  FROM shortages s
  JOIN products p ON p.id = s.product_id
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN users ur ON ur.id = s.reported_by
  LEFT JOIN users uu ON uu.id = s.updated_by
`;

shortagesRouter.get('/', async (req, res, next) => {
  try {
    const statusParam = typeof req.query.status === 'string' ? req.query.status : 'pendiente';
    const params: unknown[] = [];
    let whereClause = '';

    if (statusParam !== 'all') {
      const parsedStatus = statusEnum.parse(statusParam);
      params.push(parsedStatus);
      whereClause = `WHERE s.status = $1`;
    }

    const result = await pool.query(
      `${SHORTAGE_SELECT_SQL}
       ${whereClause}
       ORDER BY
         CASE s.status WHEN 'pendiente' THEN 1 WHEN 'pedido' THEN 2 ELSE 3 END ASC,
         CASE s.urgency WHEN 'urgente' THEN 1 WHEN 'alta' THEN 2 ELSE 3 END ASC,
         s.created_at DESC
       LIMIT 200`,
      params
    );

    const countsRes = await pool.query(
      `SELECT status, COUNT(*)::int AS count
       FROM shortages
       GROUP BY status`
    );

    const counts: Record<string, number> = { pendiente: 0, pedido: 0, resuelto: 0 };
    for (const row of countsRes.rows) {
      counts[row.status] = row.count;
    }

    res.json({ shortages: result.rows, counts });
  } catch (err) {
    next(err);
  }
});

shortagesRouter.get('/whatsapp-text', async (req, res, next) => {
  try {
    const statusParam = typeof req.query.status === 'string' ? req.query.status : 'pendiente';
    const validStatus = statusEnum.parse(statusParam);

    const result = await pool.query(
      `SELECT p.name AS product_name, p.brand, c.name AS category_name,
              s.urgency, s.suggested_qty, s.note
       FROM shortages s
       JOIN products p ON p.id = s.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE s.status = $1
       ORDER BY
         CASE s.urgency WHEN 'urgente' THEN 1 WHEN 'alta' THEN 2 ELSE 3 END ASC,
         s.created_at ASC`,
      [validStatus]
    );

    const text = formatShortagesForWhatsApp(
      result.rows.map((r) => ({
        productName: r.product_name,
        brand: r.brand,
        categoryName: r.category_name,
        urgency: r.urgency as ShortageUrgency,
        suggestedQty: r.suggested_qty,
        note: r.note,
      })),
      { storeName: config.storeName }
    );

    res.json({ text, count: result.rows.length });
  } catch (err) {
    next(err);
  }
});

shortagesRouter.post('/', uploadProductImage.single('image'), async (req, res, next) => {
  try {
    // Permite enviar new_product serializado como JSON string cuando viene multipart/form-data
    const rawBody = { ...req.body };
    if (typeof rawBody.new_product === 'string') {
      rawBody.new_product = JSON.parse(rawBody.new_product);
    }

    const data = createShortageSchema.parse(rawBody);
    const userId = getActiveUserId(req);
    const uploadedImage = await resolveUploadedImageUrl(req.file);

    const created = await withTransaction(async (client) => {
      let targetProductId = data.product_id;

      if (!targetProductId && data.new_product) {
        const np = data.new_product;
        const boxPrice =
          np.box_price !== undefined && np.box_price !== null
            ? Math.round(np.box_price * 100) / 100
            : null;
        const boxLabel = boxPrice !== null ? np.box_label?.trim() || 'Caja' : null;
        const prodRes = await client.query(
          `INSERT INTO products (name, category_id, current_price, box_price, box_label, unit, brand, image_url, updated_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id`,
          [
            np.name,
            np.category_id ?? null,
            np.current_price ?? 0,
            boxPrice,
            boxLabel,
            np.unit ?? 'unidad',
            np.brand ?? null,
            uploadedImage,
            userId,
          ]
        );
        targetProductId = prodRes.rows[0].id;
      } else if (targetProductId) {
        const exists = await client.query('SELECT id FROM products WHERE id = $1', [targetProductId]);
        if (exists.rows.length === 0) {
          throw new HttpError(404, 'El producto seleccionado no existe');
        }
      }

      const shortageRes = await client.query(
        `INSERT INTO shortages (product_id, status, urgency, suggested_qty, note, reported_by, updated_by)
         VALUES ($1, 'pendiente', $2, $3, $4, $5, $5)
         RETURNING id`,
        [
          targetProductId,
          data.urgency,
          data.suggested_qty || null,
          data.note || null,
          userId,
        ]
      );

      const full = await client.query(`${SHORTAGE_SELECT_SQL} WHERE s.id = $1`, [
        shortageRes.rows[0].id,
      ]);
      return full.rows[0];
    });

    sseHub.broadcast('shortage_updated', { action: 'created', shortage: created });
    if (data.new_product) {
      sseHub.broadcast('product_updated', { action: 'created', productId: created.product_id });
    }

    res.status(201).json({ shortage: created });
  } catch (err) {
    next(err);
  }
});

shortagesRouter.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'ID de faltante inválido');
    }

    const data = patchShortageSchema.parse(req.body);
    const userId = getActiveUserId(req);

    const existing = await pool.query('SELECT id FROM shortages WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      throw new HttpError(404, 'Registro de faltante no encontrado');
    }

    await pool.query(
      `UPDATE shortages
       SET status = COALESCE($1, status),
           urgency = COALESCE($2, urgency),
           suggested_qty = CASE WHEN $3::boolean THEN $4 ELSE suggested_qty END,
           note = CASE WHEN $5::boolean THEN $6 ELSE note END,
           updated_by = COALESCE($7, updated_by)
       WHERE id = $8`,
      [
        data.status ?? null,
        data.urgency ?? null,
        data.suggested_qty !== undefined,
        data.suggested_qty ?? null,
        data.note !== undefined,
        data.note ?? null,
        userId,
        id,
      ]
    );

    const full = await pool.query(`${SHORTAGE_SELECT_SQL} WHERE s.id = $1`, [id]);
    const shortage = full.rows[0];
    sseHub.broadcast('shortage_updated', { action: 'updated', shortage });
    res.json({ shortage });
  } catch (err) {
    next(err);
  }
});

shortagesRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'ID de faltante inválido');
    }

    const deleted = await pool.query('DELETE FROM shortages WHERE id = $1 RETURNING id', [id]);
    if (deleted.rows.length === 0) {
      throw new HttpError(404, 'Registro de faltante no encontrado');
    }

    sseHub.broadcast('shortage_updated', { action: 'deleted', id });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
