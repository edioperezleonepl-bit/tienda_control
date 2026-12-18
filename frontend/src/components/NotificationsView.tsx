import { CheckCheck, TrendingDown, TrendingUp } from 'lucide-react';
import type { StoreNotification } from '../types';
import { ProductAvatar } from './ProductAvatar';

interface NotificationsViewProps {
  notifications: StoreNotification[];
  unreadCount: number;
  currencySymbol: string;
  onMarkRead: (id: number) => void;
  onMarkAllRead: () => void;
}

export function NotificationsView({
  notifications,
  unreadCount,
  currencySymbol,
  onMarkRead,
  onMarkAllRead,
}: NotificationsViewProps) {
  return (
    <section>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Alertas de precios</h2>
          <div style={{ fontSize: 13, color: '#6B7280' }}>
            {unreadCount > 0
              ? `${unreadCount} novedades sin revisar`
              : 'Todo el equipo está al día con los precios'}
          </div>
        </div>

        {unreadCount > 0 && (
          <button type="button" className="btn-secondary" onClick={onMarkAllRead}>
            <CheckCheck size={18} />
            Marcar todas
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="empty-state">
          Aún no hay cambios de precios registrados.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notifications.map((n) => {
            const oldP = n.metadata?.old_price;
            const newP = n.metadata?.new_price;
            const isUp = typeof oldP === 'number' && typeof newP === 'number' && newP > oldP;

            return (
              <article
                key={n.id}
                className="card"
                onClick={() => !n.is_read && onMarkRead(n.id)}
                style={{
                  borderLeft: n.is_read ? '1px solid #E5E7EB' : '4px solid #DC2626',
                  background: n.is_read ? '#FFFFFF' : '#FFFDF7',
                  cursor: n.is_read ? 'default' : 'pointer',
                }}
              >
                <div className="card-row">
                  <ProductAvatar
                    imageUrl={n.product_image_url}
                    name={n.metadata?.product_name || n.title}
                    icon={isUp ? '📈' : '📉'}
                    size={54}
                  />

                  <div className="card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 15 }}>{n.title}</strong>
                      {!n.is_read && (
                        <span className="pill pill-urgente" style={{ flexShrink: 0 }}>
                          Nuevo
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 14, marginTop: 3 }}>
                      {typeof oldP === 'number' && typeof newP === 'number' ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontWeight: 700,
                          }}
                          className="tabular"
                        >
                          {isUp ? (
                            <TrendingUp size={16} color="#DC2626" />
                          ) : (
                            <TrendingDown size={16} color="#15803D" />
                          )}
                          <span style={{ textDecoration: 'line-through', color: '#6B7280' }}>
                            {currencySymbol}
                            {oldP.toFixed(2)}
                          </span>
                          <span>→</span>
                          <span style={{ color: '#0F766E', fontSize: 16 }}>
                            {currencySymbol}
                            {newP.toFixed(2)}
                          </span>
                        </span>
                      ) : (
                        n.body
                      )}
                    </div>

                    <div className="card-meta" style={{ marginTop: 4 }}>
                      {n.metadata?.reason ? `Motivo: ${n.metadata.reason} · ` : ''}
                      {n.created_by_name ? `Por ${n.created_by_name} · ` : ''}
                      {new Date(n.created_at).toLocaleString('es-ES', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
