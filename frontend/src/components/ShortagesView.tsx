import { Check, MessageSquareShare, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type { Shortage, ShortageStatus } from '../types';
import { ProductAvatar } from './ProductAvatar';

interface ShortagesViewProps {
  shortages: Shortage[];
  counts: Record<ShortageStatus, number>;
  activeStatus: ShortageStatus;
  currencySymbol: string;
  loading: boolean;
  onChangeStatusTab: (status: ShortageStatus) => void;
  onOpenAddModal: () => void;
  onOpenWhatsAppModal: () => void;
  onUpdateStatus: (id: number, status: ShortageStatus) => void;
  onDelete: (id: number) => void;
}

const URGENCY_LABELS = {
  urgente: '🔴 Urgente',
  alta: '🟠 Alta',
  normal: 'Normal',
};

export function ShortagesView({
  shortages,
  counts,
  activeStatus,
  currencySymbol,
  loading,
  onChangeStatusTab,
  onOpenAddModal,
  onOpenWhatsAppModal,
  onUpdateStatus,
  onDelete,
}: ShortagesViewProps) {
  return (
    <section>
      <div className="hero-actions">
        <button type="button" className="btn-primary-xl" onClick={onOpenAddModal}>
          <Plus size={22} />
          Añadir faltante
        </button>
        <button type="button" className="btn-whatsapp" onClick={onOpenWhatsAppModal}>
          <MessageSquareShare size={20} />
          Lista WhatsApp
        </button>
      </div>

      <div className="segmented" role="tablist" aria-label="Estados de faltantes">
        {(['pendiente', 'pedido', 'resuelto'] as ShortageStatus[]).map((st) => {
          const labels: Record<ShortageStatus, string> = {
            pendiente: `Pendientes (${counts.pendiente ?? 0})`,
            pedido: `Pedidos (${counts.pedido ?? 0})`,
            resuelto: `Resueltos (${counts.resuelto ?? 0})`,
          };
          return (
            <button
              key={st}
              type="button"
              role="tab"
              aria-selected={activeStatus === st}
              className={`segmented-btn ${activeStatus === st ? 'active' : ''}`}
              onClick={() => onChangeStatusTab(st)}
            >
              {labels[st]}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="empty-state">Cargando lista de faltantes...</div>
      ) : shortages.length === 0 ? (
        <div className="empty-state">
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>
            No hay productos en “{activeStatus}”
          </div>
          <div style={{ fontSize: 13 }}>
            Usa el botón verde <strong>+ Añadir faltante</strong> apenas se agote un artículo.
          </div>
        </div>
      ) : (
        <div className="cards-grid">
          {shortages.map((item) => (
            <article key={item.id} className="card">
              <div className="card-row">
                <ProductAvatar
                  imageUrl={item.product_image_url}
                  name={item.product_name}
                  icon={item.category_icon}
                  color={item.category_color}
                />

                <div className="card-body">
                  <h3 className="card-title">{item.product_name}</h3>
                  <div className="card-meta">
                    {item.category_name || 'Sin categoría'} · Ref:{' '}
                    <strong className="tabular">
                      {currencySymbol}
                      {item.current_price.toFixed(2)}
                    </strong>
                    {item.reported_by_name ? ` · Por ${item.reported_by_name}` : ''}
                  </div>

                  <div className="pill-row">
                    <span className={`pill pill-${item.urgency}`}>
                      {URGENCY_LABELS[item.urgency]}
                    </span>
                    {item.suggested_qty && (
                      <span className="pill pill-qty">Pedir: {item.suggested_qty}</span>
                    )}
                  </div>
                </div>
              </div>

              {item.note && <div className="note-box">📝 {item.note}</div>}

              <div className="card-actions">
                {item.status === 'pendiente' && (
                  <>
                    <button
                      type="button"
                      className="btn-action primary"
                      onClick={() => onUpdateStatus(item.id, 'pedido')}
                    >
                      <ShoppingCart size={16} />
                      Marcar pedido
                    </button>
                    <button
                      type="button"
                      className="btn-action ok"
                      onClick={() => onUpdateStatus(item.id, 'resuelto')}
                    >
                      <Check size={16} />
                      Reabastecido
                    </button>
                  </>
                )}

                {item.status === 'pedido' && (
                  <>
                    <button
                      type="button"
                      className="btn-action ok"
                      onClick={() => onUpdateStatus(item.id, 'resuelto')}
                    >
                      <Check size={16} />
                      Ya llegó (Reabastecido)
                    </button>
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => onUpdateStatus(item.id, 'pendiente')}
                    >
                      Volver a pendiente
                    </button>
                  </>
                )}

                {item.status === 'resuelto' && (
                  <button
                    type="button"
                    className="btn-action"
                    onClick={() => onUpdateStatus(item.id, 'pendiente')}
                  >
                    Volver a pedir
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Eliminar faltante"
                  className="btn-action"
                  style={{ flex: '0 0 auto', minWidth: 44 }}
                  onClick={() => onDelete(item.id)}
                >
                  <Trash2 size={16} color="#DC2626" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
