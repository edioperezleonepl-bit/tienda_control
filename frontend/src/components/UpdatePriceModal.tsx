import { BellRing, History, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { PriceHistoryItem, Product } from '../types';
import { ProductAvatar } from './ProductAvatar';

interface UpdatePriceModalProps {
  product: Product;
  currencySymbol: string;
  onClose: () => void;
  onUpdated: () => void;
}

export function UpdatePriceModal({
  product,
  currencySymbol,
  onClose,
  onUpdated,
}: UpdatePriceModalProps) {
  const [newPrice, setNewPrice] = useState(String(product.current_price.toFixed(2)));
  const [newBoxPrice, setNewBoxPrice] = useState(
    product.box_price !== null && product.box_price !== undefined
      ? String(product.box_price.toFixed(2))
      : ''
  );
  const [boxLabel, setBoxLabel] = useState(product.box_label ?? '');
  const [reason, setReason] = useState('');
  const [history, setHistory] = useState<PriceHistoryItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getPriceHistory(product.id)
      .then((res) => setHistory(res.price_history))
      .catch(() => {});
  }, [product.id]);

  const parsedNew = Number(newPrice);
  const parsedBox = newBoxPrice.trim() ? Number(newBoxPrice) : null;
  const diff = Number.isFinite(parsedNew) ? parsedNew - product.current_price : 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!Number.isFinite(parsedNew) || parsedNew < 0) {
      setError('Ingresa un precio por unidad válido mayor o igual a 0.');
      return;
    }
    if (parsedBox !== null && (!Number.isFinite(parsedBox) || parsedBox < 0)) {
      setError('Ingresa un precio por caja válido o déjalo vacío.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await api.updateProductPrice(product.id, {
        newPrice: parsedNew,
        newBoxPrice: parsedBox,
        boxLabel: boxLabel.trim() || null,
        reason: reason.trim() || undefined,
      });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el precio');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Actualizar precio</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 14,
            padding: 10,
            borderRadius: 12,
            background: '#F8FAFC',
            border: '1px solid #E2E8F0',
          }}
        >
          <ProductAvatar
            imageUrl={product.image_url}
            name={product.name}
            icon={product.category_icon}
            color={product.category_color}
            size={52}
          />
          <div>
            <div style={{ fontWeight: 800 }}>{product.name}</div>
            <div style={{ fontSize: 13, color: '#475569' }}>
              Unidad actual:{' '}
              <strong className="tabular">
                {currencySymbol}
                {product.current_price.toFixed(2)}
              </strong>
              {product.box_price !== null && product.box_price !== undefined && (
                <>
                  {' · '}
                  {product.box_label || 'Caja'}:{' '}
                  <strong className="tabular">
                    {currencySymbol}
                    {product.box_price.toFixed(2)}
                  </strong>
                </>
              )}
            </div>
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Precio por unidad ({currencySymbol}) *</label>
            <input
              autoFocus
              type="number"
              step="0.01"
              min="0"
              className="input tabular"
              style={{ fontSize: 22, fontWeight: 800, minHeight: 54 }}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
            />
            {Math.abs(diff) >= 0.01 && (
              <div
                style={{
                  marginTop: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  color: diff > 0 ? '#DC2626' : '#15803D',
                }}
              >
                {diff > 0 ? '▲ Sube' : '▼ Baja'} {currencySymbol}
                {Math.abs(diff).toFixed(2)}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label>Precio por caja (opcional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input tabular"
                placeholder="Vacío = solo unidad"
                value={newBoxPrice}
                onChange={(e) => setNewBoxPrice(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Detalle caja (opcional)</label>
              <input
                className="input"
                placeholder="Ej. Caja 12u"
                value={boxLabel}
                onChange={(e) => setBoxLabel(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label>Motivo corto (opcional)</label>
            <input
              className="input"
              placeholder="Ej. Suba de proveedor, oferta semanal..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: '#0F766E',
              background: '#F0FDFA',
              padding: '8px 10px',
              borderRadius: 10,
              marginBottom: 14,
            }}
          >
            <BellRing size={16} style={{ flexShrink: 0 }} />
            Al guardar, se notificará en tiempo real a todo el equipo para cobrar el precio vigente.
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary-xl"
            style={{ width: '100%' }}
          >
            {saving ? 'Guardando...' : 'Guardar nuevo precio'}
          </button>
        </form>

        {history.length > 0 && (
          <div style={{ marginTop: 18, borderTop: '1px solid #E5E7EB', paddingTop: 12 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 13,
                fontWeight: 800,
                marginBottom: 8,
              }}
            >
              <History size={15} />
              Últimos cambios de precio
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {history.slice(0, 5).map((h) => (
                <div
                  key={h.id}
                  style={{
                    fontSize: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 8px',
                    background: '#F9FAFB',
                    borderRadius: 8,
                  }}
                >
                  <span>
                    <strong className="tabular">
                      {h.price_type === 'box' ? '[Caja] ' : ''}
                      {currencySymbol}
                      {h.old_price.toFixed(2)} → {currencySymbol}
                      {h.new_price.toFixed(2)}
                    </strong>
                    {h.reason ? ` · ${h.reason}` : ''}
                  </span>
                  <span style={{ color: '#6B7280', flexShrink: 0 }}>
                    {new Date(h.changed_at).toLocaleDateString('es-ES')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
