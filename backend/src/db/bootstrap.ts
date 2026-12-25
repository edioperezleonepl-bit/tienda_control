import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { pool } from './pool.js';

/**
 * Inicializa tablas si AUTO_INIT_DB=true y aplica migraciones idempotentes
 * (como agregar box_price / box_label / price_type en bases ya existentes).
 */
export async function ensureDbInitialized(): Promise<void> {
  const check = await pool.query<{ exists: boolean }>(
    `SELECT to_regclass('public.users') IS NOT NULL AS exists`
  );

  const tablesExist = Boolean(check.rows[0]?.exists);

  if (!tablesExist && config.autoInitDb) {
    console.log('[db:bootstrap] Base vacía detectada. Aplicando schema.sql y seed.sql...');
    const schemaSql = await fs.readFile(
      path.join(config.repoRoot, 'database', 'schema.sql'),
      'utf-8'
    );
    const seedSql = await fs.readFile(
      path.join(config.repoRoot, 'database', 'seed.sql'),
      'utf-8'
    );

    await pool.query(schemaSql);
    await pool.query(seedSql);
    console.log('[db:bootstrap] Base de datos inicializada automáticamente.');
    return;
  }

  if (tablesExist) {
    await pool.query(`
      ALTER TABLE products
        ADD COLUMN IF NOT EXISTS box_price NUMERIC(10, 2) CHECK (box_price IS NULL OR box_price >= 0),
        ADD COLUMN IF NOT EXISTS box_label VARCHAR(40),
        ADD COLUMN IF NOT EXISTS image_adjusted BOOLEAN NOT NULL DEFAULT FALSE;

      ALTER TABLE price_history
        ADD COLUMN IF NOT EXISTS price_type VARCHAR(16) NOT NULL DEFAULT 'unit' CHECK (price_type IN ('unit', 'box'));

      CREATE TABLE IF NOT EXISTS clientes_fiado (
        id         SERIAL PRIMARY KEY,
        nombre     VARCHAR(120) NOT NULL,
        referencia VARCHAR(160),
        creado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_clientes_fiado_nombre_trgm
        ON clientes_fiado USING GIN (lower(nombre) gin_trgm_ops);

      CREATE TABLE IF NOT EXISTS fiados (
        id              SERIAL PRIMARY KEY,
        cliente_id      INTEGER NOT NULL REFERENCES clientes_fiado(id) ON DELETE CASCADE,
        monto_total     NUMERIC(10, 2) NOT NULL CHECK (monto_total > 0),
        saldo_pendiente NUMERIC(10, 2) NOT NULL CHECK (saldo_pendiente >= 0),
        descripcion     TEXT NOT NULL,
        estado          VARCHAR(16) NOT NULL DEFAULT 'PENDIENTE'
                        CHECK (estado IN ('PENDIENTE', 'PAGADO')),
        creado_por      INTEGER REFERENCES users(id) ON DELETE SET NULL,
        pagado_por      INTEGER REFERENCES users(id) ON DELETE SET NULL,
        fecha_fiado     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        fecha_pago      TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_fiados_estado_fecha
        ON fiados (estado, fecha_fiado DESC);
      CREATE INDEX IF NOT EXISTS idx_fiados_cliente
        ON fiados (cliente_id, estado);
    `);
  }
}
