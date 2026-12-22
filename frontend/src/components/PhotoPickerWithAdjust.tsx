import { Camera, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { adjustProductPhotoToWhiteBg } from '../utils/imageAutoAdjust';

interface PhotoPickerWithAdjustProps {
  initialPreviewUrl?: string | null;
  onFileReady: (file: File | null) => void;
  onError?: (message: string) => void;
}

export function PhotoPickerWithAdjust({
  initialPreviewUrl = null,
  onFileReady,
  onError,
}: PhotoPickerWithAdjustProps) {
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialPreviewUrl);
  const [isAdjusted, setIsAdjusted] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [adjustStatus, setAdjustStatus] = useState('Ajustando...');

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleSelectFile(file: File | null) {
    if (!file) return;
    setOriginalFile(file);
    setCurrentFile(file);
    setIsAdjusted(false);
    setPreviewUrl(URL.createObjectURL(file));
    onFileReady(file);
  }

  async function handleAdjust() {
    const source = originalFile ?? currentFile;
    if (!source) return;
    setAdjusting(true);
    setAdjustStatus('Iniciando recorte...');
    try {
      const adjusted = await adjustProductPhotoToWhiteBg(source, setAdjustStatus);
      setCurrentFile(adjusted);
      setIsAdjusted(true);
      setPreviewUrl(URL.createObjectURL(adjusted));
      onFileReady(adjusted);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'No se pudo ajustar la foto');
    } finally {
      setAdjusting(false);
    }
  }

  function handleRestoreOriginal() {
    if (!originalFile) return;
    setCurrentFile(originalFile);
    setIsAdjusted(false);
    setPreviewUrl(URL.createObjectURL(originalFile));
    onFileReady(originalFile);
  }

  return (
    <div className="field">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Vista previa del producto"
            className="thumb"
            style={{ width: 76, height: 76, background: '#FFFFFF' }}
          />
        ) : (
          <div className="thumb" style={{ width: 76, height: 76 }}>
            📷
          </div>
        )}

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label className="btn-secondary" style={{ width: '100%' }}>
            <Camera size={18} />
            {currentFile ? 'Cambiar foto' : 'Tomar foto / subir imagen'}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
            />
          </label>

          {currentFile && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-action primary"
                disabled={adjusting}
                onClick={handleAdjust}
                title="Recorta el fondo, centra el producto y lo deja sobre fondo blanco"
              >
                <Sparkles size={16} />
                {adjusting
                  ? adjustStatus
                  : isAdjusted
                  ? 'Ajustado (fondo blanco ✓)'
                  : 'Ajustar (fondo blanco)'}
              </button>

              {isAdjusted && originalFile && (
                <button
                  type="button"
                  className="btn-action"
                  style={{ flex: '0 0 auto' }}
                  onClick={handleRestoreOriginal}
                  title="Volver a la foto original"
                >
                  <RotateCcw size={15} />
                  Original
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {currentFile && (
        <div style={{ fontSize: 12, color: '#6B7280', marginTop: 6 }}>
          Toca <strong>Ajustar (fondo blanco)</strong> para recortar el producto, centrarlo y darle fondo blanco limpio.
        </div>
      )}
    </div>
  );
}
