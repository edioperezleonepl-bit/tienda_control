import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ProductAvatarProps {
  imageUrl?: string | null;
  name: string;
  icon?: string | null;
  color?: string | null;
  size?: number;
  zoomable?: boolean;
}

export function ProductAvatar({
  imageUrl,
  name,
  icon,
  color,
  size = 68,
  zoomable = true,
}: ProductAvatarProps) {
  const [failed, setFailed] = useState(false);
  const [openZoom, setOpenZoom] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    if (!openZoom) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenZoom(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openZoom]);

  if (imageUrl && !failed) {
    return (
      <>
        <img
          src={imageUrl}
          alt={name}
          className="thumb"
          style={{
            width: size,
            height: size,
            cursor: zoomable ? 'zoom-in' : undefined,
          }}
          title={zoomable ? 'Tocar para ver imagen más grande' : undefined}
          onError={() => setFailed(true)}
          onClick={
            zoomable
              ? (e) => {
                  e.stopPropagation();
                  setOpenZoom(true);
                }
              : undefined
          }
        />

        {openZoom && (
          <div
            className="modal-backdrop"
            style={{ alignItems: 'center', padding: 16, zIndex: 80 }}
            onClick={(e) => {
              e.stopPropagation();
              setOpenZoom(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: '#FFFFFF',
                borderRadius: 20,
                padding: 14,
                maxWidth: 460,
                width: '100%',
                boxShadow: '0 20px 45px rgba(0, 0, 0, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <strong style={{ fontSize: 16, lineHeight: 1.25 }}>{name}</strong>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Cerrar vista ampliada"
                  onClick={() => setOpenZoom(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: 14,
                  border: '1px solid #E5E7EB',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                <img
                  src={imageUrl}
                  alt={name}
                  style={{
                    width: '100%',
                    maxHeight: '70vh',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div
      className="thumb"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundColor: color ? `${color}18` : undefined,
        borderColor: color ? `${color}40` : undefined,
      }}
    >
      <span>{icon || '📦'}</span>
    </div>
  );
}
