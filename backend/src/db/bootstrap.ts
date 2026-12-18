import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { pool } from './pool.js';

/**
 * Si AUTO_INIT_DB=true (útil en hostings gratuitos sin consola SSH),
 * verifica si la tabla `users` existe; si no existe, aplica schema.sql + seed.sql.
 */
export async function ensureDbInitialized(): Promise<void> {
  if (!config.autoInitDb) return;

  const check = await pool.query<{ exists: boolean }>(
    `SELECT to_regclass('public.users') IS NOT NULL AS exists`
  );

  if (check.rows[0]?.exists) {
    return;
  }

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
}
