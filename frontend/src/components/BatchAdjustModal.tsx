import { CheckCircle2, Sparkles, Square, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { api } from '../api/client';
import type { Product } from '../types';
import { adjustProductPhotoToWhiteBg, hasWhiteCorners } from '../utils/imageAutoAdjust';

interface BatchAdjustModalProps {
  products: Product[];
  onClose: () => void;
  onFinished: () => void;
}

export function BatchAdjustModal({
  products,
  onClose,
  onFinished,
}: BatchAdjustModalProps) {
  const candidates = products.filter((p) => Boolean(p.image_url) && !p.image_adjusted);

  const [running, setRunning] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentName, setCurrentName] = useState('');
  const [statusText, setStatusText] = useState('');
  const [completed, setCompleted] = useState(false);
  const stopRef = useRef(false);

  async function handleStart() {
    if (candidates.length === 0) return;
    stopRef.current = false;
    setRunning(true);
    setCompleted(false);
    setDoneCount(0);
    setSkippedCount(0);
    setErrorCount(0);

    let processedOk = 0;
    let skipped = 0;
    let errors = 0;

    for (let i = 0; i < candidates.length; i++) {
      if (stopRef.current) break;

      const prod = candidates[i];
      setCurrentIndex(i + 1);
      setCurrentName(prod.name);

      try {
        setStatusText('Descargando foto...');
        const resp = await fetch(prod.image_url!, { mode: 'cors' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const blob = await resp.blob();
        const file = new File([blob], `prod_${prod.id}.jpg`, {
          type: blob.type || 'image/jpeg',
        });

        // Si ya tiene las 4 esquinas blanco puro, solo la marcamos como ajustada sin re-subir
        const alreadyWhite = await hasWhiteCorners(file);
        if (alreadyWhite) {
          const fd = new FormData();
          fd.append('image_adjusted', 'true');
          await api.updateProduct(prod.id, fd);
          skipped++;
          setSkippedCount(skipped);
          continue;
        }

        const adjustedFile = await adjustProductPhotoToWhiteBg(file, setStatusText);
        setStatusText('Guardando foto recortada...');
        const fd = new FormData();
        fd.append('image', adjustedFile);
        fd.append('image_adjusted', 'true');
        await api.updateProduct(prod.id, fd);

        processedOk++;
        setDoneCount(processedOk);
      } catch {
        errors++;
        setErrorCount(errors);
      }
    }

    setRunning(false);
    setCompleted(true);
    setStatusText(stopRef.current ? 'Proceso detenido por el usuario.' : '¡Proceso terminado!');
    onFinished();
  }

  function handleStop() {
    stopRef.current = true;
    setStatusText('Deteniendo después de la foto actual...');
  }

  const total = candidates.length;
  const progressPct = total > 0 ? Math.round((currentIndex / total) * 100) : 0;

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!running) onClose();
      }}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Ajustar fotos pendientes</h2>
          {!running && (
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
              <X size={20} />
            </button>
          )}
        </div>

        {total === 0 && !completed ? (
          <div className="empty-state" style={{ marginBottom: 12 }}>
            <CheckCircle2 size={32} color="#15803D" style={{ marginBottom: 8 }} />
            <div style={{ fontWeight: 800, fontSize: 16 }}>
              No hay fotos pendientes por ajustar
            </div>
            <div style={{ fontSize: 13, marginTop: 4 }}>
              Todos los productos con foto visible ya tienen su imagen ajustada.
            </div>
          </div>
        ) : (
          <>
            <p style={{ marginTop: 0, fontSize: 14, color: '#475569' }}>
              Se encontraron <strong>{total}</strong>{' '}
              {total === 1 ? 'producto con foto' : 'productos con fotos'} sin ajustar en esta vista.
              Cada foto se recortará con IA, se centrará sobre fondo blanco y se guardará automáticamente.
            </p>

            {(running || completed) && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 13,
                    fontWeight: 800,
                    marginBottom: 6,
                  }}
                >
                  <span>
                    {currentIndex} / {total} {currentName ? `· ${currentName}` : ''}
                  </span>
                  <span>{progressPct}%</span>
                </div>

                <div
                  style={{
                    height: 10,
                    borderRadius: 999,
                    background: '#E2E8F0',
                    overflow: 'hidden',
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${progressPct}%`,
                      background: '#0F766E',
                      transition: 'width 0.2s ease',
                    }}
                  />
                </div>

                <div style={{ fontSize: 13, color: '#0F766E', fontWeight: 700 }}>
                  {statusText}
                </div>

                <div style={{ fontSize: 12, color: '#6B7280', marginTop: 6 }}>
                  Ajustadas: <strong>{doneCount}</strong> · Ya estaban blancas:{' '}
                  <strong>{skippedCount}</strong>
                  {errorCount > 0 ? ` · Con error: ${errorCount}` : ''}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              {!running && !completed && (
                <button
                  type="button"
                  className="btn-primary-xl"
                  style={{ width: '100%' }}
                  onClick={handleStart}
                >
                  <Sparkles size={20} />
                  Ajustar todas ({total})
                </button>
              )}

              {running && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ width: '100%', borderColor: '#DC2626', color: '#DC2626' }}
                  onClick={handleStop}
                >
                  <Square size={16} />
                  Detener proceso
                </button>
              )}

              {completed && (
                <button
                  type="button"
                  className="btn-primary-xl"
                  style={{ width: '100%' }}
                  onClick={onClose}
                >
                  Listo, volver al catálogo
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
