import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
const repoRoot = path.resolve(__dirname, '../..');
export const config = {
    port: Number(process.env.PORT ?? 3001),
    databaseUrl: process.env.DATABASE_URL ??
        'postgresql://postgres:postgres@localhost:5432/tienda_abarrotes',
    storeName: process.env.STORE_NAME ?? 'Mi Tienda de Abarrotes',
    currencySymbol: process.env.CURRENCY_SYMBOL ?? '$',
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    autoInitDb: process.env.AUTO_INIT_DB === 'true',
    cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
        apiKey: process.env.CLOUDINARY_API_KEY ?? '',
        apiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
    },
    uploadsDir: path.resolve(__dirname, '../uploads'),
    frontendDistDir: path.join(repoRoot, 'frontend', 'dist'),
    repoRoot,
};
