import { Check, Plus, RotateCcw, Search, Trash2, UserCheck } from 'lucide-react';
import type { Fiado, FiadoEstado } from '../types';

interface FiadosViewProps {
  fiados: Fiado[];
  counts: Record<FiadoEstado, number>;
  totalPendiente: number;
  activeEstado: FiadoEstado;
  searchQuery: string;
  currencySymbol: string;
  loading: boolean;
  onChangeEstadoTab: (estado: FiadoEstado) => void;
  onSearchChange: (q: string) => void;
  onOpenNewFiado: () => void;
  onUpdateEstado: (id: number, estado: FiadoEstado) => void;
  onDelete: (id: number) => void;
}

export function FiadosView({
  fiados,
  counts,
  totalPendiente,
  activeEstado,
  searchQuery,
  currencySymbol,
  loading,
  onChangeEstadoTab,
  onSearchChange,
  onOpenNewFiado,
  onUpdateEstado,
  onDelete,
}: FiadosViewProps) {
  return (
    <section>
      <div className="hero-actions" style={{ alignItems: 'center' }}>
        <button type="button" className="btn-primary-xl" onClick={onOpenNewFiado}>
          <Plus size={22} />
          Nuevo fiado
        </button>

        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E5E7EB',
            borderRadius: 14,
            padding: '8px 14px',
            minHeight: 54,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 700, color: '#6B7280' }}>
            TOTAL POR COBRAR
          </span>
          <strong className="tabular" style={{ fontSize: 18, color: '#EA580C' }}>
            {currencySymbol}
            {totalPendiente.toFixed(2)}
          </strong>
        </div>
      </div>

      <div className="search-bar">
        <Search size={18} className="search-icon" />
        <input
          type="search"
          className="search-input"
          placeholder="Buscar por nombre del cliente o qué se fió..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <div className="segmented" role="tablist" aria-label="Estado de fiados">
        <button
          type="button"
          role="tab"
          aria-selected={activeEstado === 'PENDIENTE'}
          className={`segmented-btn ${activeEstado === 'PENDIENTE' ? 'active' : ''}`}
          onClick={() => onChangeEstadoTab('PENDIENTE')}
        >
          Pendientes ({counts.PENDIENTE ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeEstado === 'PAGADO'}
          className={`segmented-btn ${activeEstado === 'PAGADO' ? 'active' : ''}`}
          onClick={() => onChangeEstadoTab('PAGADO')}
        >
          Pagados ({counts.PAGADO ?? 0})
        </button>
      </div>

      {loading ? (
        <div className="empty-state">Cargando fiados...</div>
      ) : fiados.length === 0 ? (
        <div className="empty-state">
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>
            {activeEstado === 'PENDIENTE'
              ? 'No hay fiados pendientes'
              : 'Aún no hay fiados pagados'}
          </div>
          <div style={{ fontSize: 13 }}>
            {activeEstado === 'PENDIENTE'
              ? 'Toca + Nuevo fiado para anotar a quién se fió y qué llevó.'
              : 'Cuando marquen un fiado como pagado aparecerá aquí.'}
          </div>
        </div>
      ) : (
        <div className="cards-grid">
          {fiados.map((item) => {
            const isPaid = item.estado === 'PAGADO';
            return (
              <article
                key={item.id}
                className="card"
                style={{
                  borderLeft: isPaid ? '4px solid #15803D' : '4px solid #EA580C',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 className="card-title">{item.cliente_nombre}</h3>
                    {item.cliente_referencia && (
                      <div className="card-meta">{item.cliente_referencia}</div>
                    )}
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      className="tabular"
                      style={{
                        fontSize: 22,
                        fontWeight: 900,
                        color: isPaid ? '#15803D' : '#EA580C',
                        textDecoration: isPaid ? 'line-through' : 'none',
                      }}
                    >
                      {currencySymbol}
                      {item.monto_total.toFixed(2)}
                    </div>
                    {isPaid && (
                      <span
                        className="pill"
                        style={{ background: '#DCFCE7', color: '#15803D', marginTop: 2 }}
                      >
                        PAGADO ✓
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    padding: '8px 10px',
                    fontSize: 14,
                    textDecoration: isPaid ? 'line-through' : 'none',
                    color: isPaid ? '#6B7280' : '#111827',
                  }}
                >
                  {item.descripcion}
                </div>

                <div className="card-meta" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span>
                    📝 Fiado por: <strong>{item.creado_por_name || 'Equipo'}</strong> ·{' '}
                    {new Date(item.fecha_fiado).toLocaleString('es-ES', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>

                  {isPaid && item.fecha_pago && (
                    <span style={{ color: '#15803D', fontWeight: 600 }}>
                      <UserCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                      Cobrado por: <strong>{item.pagado_por_name || 'Equipo'}</strong> ·{' '}
                      {new Date(item.fecha_pago).toLocaleString('es-ES', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>

                <div className="card-actions">
                  {!isPaid ? (
                    <button
                      type="button"
                      className="btn-action ok"
                      onClick={() => onUpdateEstado(item.id, 'PAGADO')}
                    >
                      <Check size={17} />
                      Marcar pagado
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => onUpdateEstado(item.id, 'PENDIENTE')}
                    >
                      <RotateCcw size={16} />
                      Volver a pendiente
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label="Eliminar fiado"
                    className="btn-action"
                    style={{ flex: '0 0 auto', minWidth: 44 }}
                    onClick={() => onDelete(item.id)}
                  >
                    <Trash2 size={16} color="#DC2626" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
