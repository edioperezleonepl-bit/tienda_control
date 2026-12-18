import { createApp } from './app.js';
import { config } from './config.js';
import { ensureDbInitialized } from './db/bootstrap.js';
async function start() {
    try {
        await ensureDbInitialized();
    }
    catch (err) {
        console.error('[db:bootstrap] No se pudo auto-inicializar la BD:', err);
    }
    const app = createApp();
    app.listen(config.port, '0.0.0.0', () => {
        console.log(`[api] Tienda Ágil escuchando en http://localhost:${config.port}`);
        console.log(`[api] Imágenes servidas en /uploads -> ${config.uploadsDir}`);
    });
}
start();
