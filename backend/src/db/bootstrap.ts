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
    `);
  }
}
