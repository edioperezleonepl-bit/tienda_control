import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { pool } from './pool.js';
async function initDatabase() {
    const skipSeed = process.argv.includes('--no-seed');
    const schemaPath = path.join(config.repoRoot, 'database', 'schema.sql');
    const seedPath = path.join(config.repoRoot, 'database', 'seed.sql');
    console.log('[db:init] Leyendo schema.sql...');
    const schemaSql = await fs.readFile(schemaPath, 'utf-8');
    await pool.query(schemaSql);
    console.log('[db:init] Esquema aplicado correctamente.');
    if (!skipSeed) {
        console.log('[db:init] Leyendo seed.sql...');
        const seedSql = await fs.readFile(seedPath, 'utf-8');
        await pool.query(seedSql);
        console.log('[db:init] Datos iniciales cargados correctamente.');
    }
}
initDatabase()
    .catch((err) => {
    console.error('[db:init] Error al inicializar la base de datos:', err);
    process.exitCode = 1;
})
    .finally(async () => {
    await pool.end();
});
