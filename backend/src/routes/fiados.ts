import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db/pool.js';
import { sseHub } from '../events/sseHub.js';
import { getActiveUserId, HttpError } from '../middleware/errorHandler.js';

export const fiadosRouter = Router();

const estadoEnum = z.enum(['PENDIENTE', 'PAGADO']);

const createFiadoSchema = z
  .object({
    cliente_id: z.coerce.number().int().positive().optional(),
    nuevo_cliente: z
      .object({
        nombre: z.string().trim().min(1, 'El nombre del cliente es obligatorio').max(120),
        referencia: z.string().trim().max(160).optional().nullable(),
      })
      .optional(),
    monto_total: z.coerce.number().positive('El monto debe ser mayor a 0'),
    descripcion: z.string().trim().min(1, 'Escribe qué se fió').max(300),
  })
  .refine((val) => val.cliente_id || val.nuevo_cliente, {
    message: 'Selecciona un cliente o escribe los datos de uno nuevo',
  });

const patchFiadoSchema = z.object({
  estado: estadoEnum,
});

const FIADO_SELECT_SQL = `
  SELECT f.id, f.cliente_id, f.monto_total::float8 AS monto_total,
         f.saldo_pendiente::float8 AS saldo_pendiente, f.descripcion, f.estado,
         f.creado_por, f.pagado_por, f.fecha_fiado, f.fecha_pago,
         c.nombre AS cliente_nombre, c.referencia AS cliente_referencia,
         uc.name AS creado_por_name, up.name AS pagado_por_name
  FROM fiados f
  JOIN clientes_fiado c ON c.id = f.cliente_id
  LEFT JOIN users uc ON uc.id = f.creado_por
  LEFT JOIN users up ON up.id = f.pagado_por
`;

fiadosRouter.get('/clientes', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const params: unknown[] = [];
    let whereClause = '';

    if (q.length > 0) {
      params.push(q);
      whereClause = `WHERE (unaccent(lower(c.nombre)) ILIKE '%' || unaccent(lower($1)) || '%' OR unaccent(lower(COALESCE(c.referencia, ''))) ILIKE '%' || unaccent(lower($1)) || '%')`;
    }

    const result = await pool.query(
      `SELECT c.id, c.nombre, c.referencia, c.creado_en,
              COALESCE(SUM(f.saldo_pendiente) FILTER (WHERE f.estado = 'PENDIENTE'), 0)::float8 AS deuda_total,
              COUNT(f.id) FILTER (WHERE f.estado = 'PENDIENTE')::int AS pendientes_count
       FROM clientes_fiado c
       LEFT JOIN fiados f ON f.cliente_id = c.id
       ${whereClause}
       GROUP BY c.id
       ORDER BY deuda_total DESC, c.nombre ASC
       LIMIT 100`,
      params
    );

    res.json({ clientes: result.rows });
  } catch (err) {
    next(err);
  }
});

fiadosRouter.get('/', async (req, res, next) => {
  try {
    const estadoParam = typeof req.query.estado === 'string' ? req.query.estado.toUpperCase() : 'PENDIENTE';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const validEstado = estadoEnum.parse(estadoParam);

    const params: unknown[] = [validEstado];
    const conditions: string[] = ['f.estado = $1'];

    if (q.length > 0) {
      params.push(q);
      const qParam = `$${params.length}`;
      conditions.push(
        `(unaccent(lower(c.nombre)) ILIKE '%' || unaccent(lower(${qParam})) || '%'
          OR unaccent(lower(COALESCE(c.referencia, ''))) ILIKE '%' || unaccent(lower(${qParam})) || '%'
          OR unaccent(lower(f.descripcion)) ILIKE '%' || unaccent(lower(${qParam})) || '%')`
      );
    }

    const orderBy =
      validEstado === 'PENDIENTE'
        ? 'ORDER BY f.fecha_fiado DESC'
        : 'ORDER BY COALESCE(f.fecha_pago, f.fecha_fiado) DESC';

    const result = await pool.query(
      `${FIADO_SELECT_SQL}
       WHERE ${conditions.join(' AND ')}
       ${orderBy}
       LIMIT 200`,
      params
    );

    const summaryRes = await pool.query(
      `SELECT estado, COUNT(*)::int AS count,
              COALESCE(SUM(saldo_pendiente), 0)::float8 AS total
       FROM fiados
       GROUP BY estado`
    );

    const counts: Record<'PENDIENTE' | 'PAGADO', number> = { PENDIENTE: 0, PAGADO: 0 };
    let totalPendiente = 0;

    for (const row of summaryRes.rows) {
      if (row.estado === 'PENDIENTE') {
        counts.PENDIENTE = row.count;
        totalPendiente = row.total;
      } else if (row.estado === 'PAGADO') {
        counts.PAGADO = row.count;
      }
    }

    res.json({
      fiados: result.rows,
      counts,
      total_pendiente: totalPendiente,
    });
  } catch (err) {
    next(err);
  }
});

fiadosRouter.post('/', async (req, res, next) => {
  try {
    const data = createFiadoSchema.parse(req.body);
    const userId = getActiveUserId(req);
    const montoRounded = Math.round(data.monto_total * 100) / 100;

    const created = await withTransaction(async (client) => {
      let targetClienteId = data.cliente_id;

      if (!targetClienteId && data.nuevo_cliente) {
        const nc = data.nuevo_cliente;
        const cliRes = await client.query(
          `INSERT INTO clientes_fiado (nombre, referencia)
           VALUES ($1, $2)
           RETURNING id`,
          [nc.nombre, nc.referencia?.trim() || null]
        );
        targetClienteId = cliRes.rows[0].id;
      } else if (targetClienteId) {
        const exists = await client.query('SELECT id FROM clientes_fiado WHERE id = $1', [
          targetClienteId,
        ]);
        if (exists.rows.length === 0) {
          throw new HttpError(404, 'El cliente seleccionado no existe');
        }
      }

      const fiadoRes = await client.query(
        `INSERT INTO fiados (cliente_id, monto_total, saldo_pendiente, descripcion, estado, creado_por)
         VALUES ($1, $2, $2, $3, 'PENDIENTE', $4)
         RETURNING id`,
        [targetClienteId, montoRounded, data.descripcion, userId]
      );

      const full = await client.query(`${FIADO_SELECT_SQL} WHERE f.id = $1`, [
        fiadoRes.rows[0].id,
      ]);
      return full.rows[0];
    });

    sseHub.broadcast('fiado_updated', { action: 'created', fiado: created });
    res.status(201).json({ fiado: created });
  } catch (err) {
    next(err);
  }
});

fiadosRouter.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'ID de fiado inválido');
    }

    const data = patchFiadoSchema.parse(req.body);
    const userId = getActiveUserId(req);

    const existing = await pool.query(
      'SELECT id, monto_total::float8 AS monto_total FROM fiados WHERE id = $1',
      [id]
    );
    if (existing.rows.length === 0) {
      throw new HttpError(404, 'Registro de fiado no encontrado');
    }

    if (data.estado === 'PAGADO') {
      await pool.query(
        `UPDATE fiados
         SET estado = 'PAGADO',
             saldo_pendiente = 0,
             pagado_por = $1,
             fecha_pago = NOW()
         WHERE id = $2`,
        [userId, id]
      );
    } else {
      await pool.query(
        `UPDATE fiados
         SET estado = 'PENDIENTE',
             saldo_pendiente = monto_total,
             pagado_por = NULL,
             fecha_pago = NULL
         WHERE id = $1`,
        [id]
      );
    }

    const full = await pool.query(`${FIADO_SELECT_SQL} WHERE f.id = $1`, [id]);
    const fiado = full.rows[0];
    sseHub.broadcast('fiado_updated', { action: 'updated', fiado });
    res.json({ fiado });
  } catch (err) {
    next(err);
  }
});

fiadosRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'ID de fiado inválido');
    }

    const deleted = await pool.query('DELETE FROM fiados WHERE id = $1 RETURNING id', [id]);
    if (deleted.rows.length === 0) {
      throw new HttpError(404, 'Registro de fiado no encontrado');
    }

    sseHub.broadcast('fiado_updated', { action: 'deleted', id });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
