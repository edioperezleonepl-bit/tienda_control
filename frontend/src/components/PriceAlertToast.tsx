import { BellRing, X } from 'lucide-react';

interface PriceAlertToastProps {
  title: string;
  body: string;
  onOpenAlerts: () => void;
  onClose: () => void;
}

export function PriceAlertToast({
  title,
  body,
  onOpenAlerts,
  onClose,
}: PriceAlertToastProps) {
  return (
    <div className="toast-banner" role="status">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <BellRing size={20} color="#FDE047" style={{ flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 13 }}>{title}</div>
          <div style={{ fontSize: 12, opacity: 0.9 }}>{body}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <button
          type="button"
          onClick={onOpenAlerts}
          style={{
            border: 'none',
            borderRadius: 8,
            padding: '6px 10px',
            background: '#0F766E',
            color: '#fff',
            fontWeight: 700,
            fontSize: 12,
          }}
        >
          Ver
        </button>
        <button
          type="button"
          aria-label="Cerrar aviso"
          onClick={onClose}
          style={{
            border: 'none',
            background: 'transparent',
            color: '#9CA3AF',
            padding: 4,
          }}
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
