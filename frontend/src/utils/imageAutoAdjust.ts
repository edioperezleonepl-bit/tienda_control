/**
 * Recorta el producto real de una foto usando segmentación con IA en el navegador
 * (@imgly/background-removal), elimina estantes/fondos complejos, recorta los bordes
 * vacíos y centra el producto sobre un lienzo cuadrado 600x600 con fondo blanco (#FFFFFF).
 */
export async function adjustProductPhotoToWhiteBg(
  file: File,
  onStatus?: (status: string) => void
): Promise<File> {
  onStatus?.('Cargando recorte IA...');
  const { removeBackground } = await import('@imgly/background-removal');

  const transparentBlob = await removeBackground(file, {
    model: 'isnet_quint8',
    output: {
      format: 'image/png',
    },
    progress: (key, current, total) => {
      if (key.startsWith('fetch:') && total > 0) {
        const pct = Math.min(99, Math.round((current / total) * 100));
        onStatus?.(`Preparando IA (${pct}%)...`);
      } else if (key.startsWith('compute:')) {
        onStatus?.('Recortando producto...');
      }
    },
  });

  onStatus?.('Centrando sobre fondo blanco...');
  const cutoutImg = await loadImageFromBlob(transparentBlob);

  const w = cutoutImg.width;
  const h = cutoutImg.height;
  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) {
    throw new Error('No se pudo inicializar el procesador de imagen.');
  }

  workCtx.drawImage(cutoutImg, 0, 0, w, h);
  const { data } = workCtx.getImageData(0, 0, w, h);

  // Encontrar el bounding box real de los píxeles sólidos del producto (alpha > 110)
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha > 110) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  const hasValidCrop = maxX > minX && maxY > minY;
  const cropX = hasValidCrop ? minX : 0;
  const cropY = hasValidCrop ? minY : 0;
  const cropW = hasValidCrop ? maxX - minX + 1 : w;
  const cropH = hasValidCrop ? maxY - minY + 1 : h;

  // Dibujar centrado y al máximo tamaño posible en 600x600 con fondo blanco
  const outSize = 600;
  const padding = 42;
  const maxInner = outSize - padding * 2;
  const fitScale = Math.min(maxInner / cropW, maxInner / cropH);
  const drawW = Math.round(cropW * fitScale);
  const drawH = Math.round(cropH * fitScale);
  const drawX = Math.round((outSize - drawW) / 2);
  const drawY = Math.round((outSize - drawH) / 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('No se pudo crear la imagen final.');
  }

  outCtx.fillStyle = '#FFFFFF';
  outCtx.fillRect(0, 0, outSize, outSize);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, drawX, drawY, drawW, drawH);

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No se pudo exportar la imagen ajustada.'))),
      'image/jpeg',
      0.92
    );
  });

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'producto';
  return new File([blob], `${baseName}_ajustado.jpg`, { type: 'image/jpeg' });
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen recortada.'));
    };
    img.src = url;
  });
}

/**
 * Verifica si las 4 esquinas de una foto ya son blanco puro (como las generadas
 * por el ajuste previo), para evitar reprocesar fotos que ya están listas.
 */
export async function hasWhiteCorners(file: File): Promise<boolean> {
  const img = await loadImageFromBlob(file);
  const w = img.width;
  const h = img.height;
  if (w < 10 || h < 10) return false;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  ctx.drawImage(img, 0, 0);
  const points = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
  ];

  return points.every(([x, y]) => {
    const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
    return r >= 245 && g >= 245 && b >= 245;
  });
}
