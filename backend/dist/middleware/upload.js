import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
fs.mkdirSync(config.uploadsDir, { recursive: true });
const ALLOWED_MIME_TYPES = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
};
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, config.uploadsDir);
    },
    filename: (_req, file, cb) => {
        const ext = ALLOWED_MIME_TYPES[file.mimetype] ?? '.jpg';
        const randomId = crypto.randomBytes(8).toString('hex');
        cb(null, `prod_${Date.now()}_${randomId}${ext}`);
    },
});
export const uploadProductImage = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB máximo por foto
    },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME_TYPES[file.mimetype]) {
            cb(new Error('Formato de imagen no válido. Usa JPG, PNG, WEBP o GIF.'));
            return;
        }
        cb(null, true);
    },
});
export async function resolveUploadedImageUrl(file) {
    if (!file)
        return null;
    const { cloudName, apiKey, apiSecret } = config.cloudinary;
    if (!cloudName || !apiKey || !apiSecret) {
        return `/uploads/${path.basename(file.filename)}`;
    }
    // Subida opcional a Cloudinary (útil en hostings gratuitos con disco efímero)
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'tienda-agil';
    const signatureBase = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(signatureBase).digest('hex');
    const fileBuffer = await fs.promises.readFile(file.path);
    const form = new FormData();
    form.append('file', new Blob([fileBuffer], { type: file.mimetype }), file.originalname);
    form.append('api_key', apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: form });
    // Limpia el archivo temporal local independientemente del resultado
    await fs.promises.unlink(file.path).catch(() => { });
    if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Error subiendo imagen a Cloudinary: ${errText || response.status}`);
    }
    const json = (await response.json());
    return json.secure_url ?? null;
}
