import { PlusCircle, Search, User, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { ClienteFiado } from '../types';

interface AddFiadoModalProps {
  currencySymbol: string;
  activeUserName: string;
  onClose: () => void;
  onCreated: () => void;
}

export function AddFiadoModal({
  currencySymbol,
  activeUserName,
  onClose,
  onCreated,
}: AddFiadoModalProps) {
  const [query, setQuery] = useState('');
  const [clientes, setClientes] = useState<ClienteFiado[]>([]);
  const [selectedCliente, setSelectedCliente] = useState<ClienteFiado | null>(null);
  const [createMode, setCreateMode] = useState(false);

  const [newNombre, setNewNombre] = useState('');
  const [newReferencia, setNewReferencia] = useState('');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedCliente || createMode) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api.getClientesFiado(query);
        if (active) setClientes(res.clientes.slice(0, 12));
      } catch {
        // Silencioso
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, selectedCliente, createMode]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedMonto = Number(monto);
    if (!Number.isFinite(parsedMonto) || parsedMonto <= 0) {
      setError('Ingresa un monto mayor a 0.');
      return;
    }
    if (!descripcion.trim()) {
      setError('Escribe qué se llevó fiado.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      if (selectedCliente) {
        await api.createFiado({
          cliente_id: selectedCliente.id,
          monto_total: parsedMonto,
          descripcion: descripcion.trim(),
        });
      } else if (createMode) {
        if (!newNombre.trim()) {
          throw new Error('Escribe el nombre del cliente.');
        }
        await api.createFiado({
          nuevo_cliente: {
            nombre: newNombre.trim(),
            referencia: newReferencia.trim() || undefined,
          },
          monto_total: parsedMonto,
          descripcion: descripcion.trim(),
        });
      } else {
        throw new Error('Selecciona un cliente o crea uno nuevo.');
      }

      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el fiado');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Anotar nuevo fiado</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          {!selectedCliente && !createMode && (
            <>
              <div className="search-bar">
                <Search size={18} className="search-icon" />
                <input
                  autoFocus
                  type="search"
                  className="search-input"
                  placeholder="Busca nombre del cliente..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn-secondary"
                style={{ width: '100%', marginBottom: 12, borderStyle: 'dashed' }}
                onClick={() => {
                  setCreateMode(true);
                  setNewNombre(query);
                }}
              >
                <PlusCircle size={18} />
                Nuevo cliente{query.trim() ? `: "${query.trim()}"` : ''}
              </button>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxHeight: 240,
                  overflowY: 'auto',
                }}
              >
                {clientes.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCliente(c)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: 10,
                      borderRadius: 12,
                      border: '1px solid #E5E7EB',
                      background: '#FFFFFF',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          background: '#F1F5F9',
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <User size={18} color="#475569" />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 14 }}>{c.nombre}</div>
                        {c.referencia && (
                          <div style={{ fontSize: 12, color: '#6B7280' }}>{c.referencia}</div>
                        )}
                      </div>
                    </div>

                    {c.deuda_total > 0 && (
                      <span
                        className="tabular"
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: '#EA580C',
                          flexShrink: 0,
                        }}
                      >
                        Debe {currencySymbol}
                        {c.deuda_total.toFixed(2)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}

          {selectedCliente && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: 10,
                borderRadius: 12,
                background: '#F0FDFA',
                border: '1px solid #99F6E4',
                marginBottom: 14,
              }}
            >
              <div>
                <div style={{ fontWeight: 800 }}>{selectedCliente.nombre}</div>
                <div style={{ fontSize: 12, color: '#0F766E' }}>
                  {selectedCliente.referencia || 'Cliente registrado'}
                  {selectedCliente.deuda_total > 0
                    ? ` · Debe actual: ${currencySymbol}${selectedCliente.deuda_total.toFixed(2)}`
                    : ''}
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
                onClick={() => setSelectedCliente(null)}
              >
                Cambiar
              </button>
            </div>
          )}

          {createMode && (
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                marginBottom: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 14 }}>Nuevo cliente</strong>
                <button
                  type="button"
                  onClick={() => setCreateMode(false)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#0F766E',
                    fontWeight: 700,
                  }}
                >
                  ← Buscar existente
                </button>
              </div>

              <div className="field">
                <label>Nombre del cliente *</label>
                <input
                  autoFocus
                  required
                  className="input"
                  placeholder="Ej. Don Carlos, Doña María..."
                  value={newNombre}
                  onChange={(e) => setNewNombre(e.target.value)}
                />
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label>Referencia o apodo (opcional)</label>
                <input
                  className="input"
                  placeholder="Ej. Casa azul, taller de motos..."
                  value={newReferencia}
                  onChange={(e) => setNewReferencia(e.target.value)}
                />
              </div>
            </div>
          )}

          {(selectedCliente || createMode) && (
            <>
              <div className="field">
                <label>Monto fiado ({currencySymbol}) *</label>
                <input
                  autoFocus={Boolean(selectedCliente)}
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input tabular"
                  style={{ fontSize: 22, fontWeight: 800, minHeight: 52 }}
                  placeholder="0.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Qué llevó / detalle *</label>
                <input
                  required
                  className="input"
                  placeholder="Ej. 2 sodas, pan y 1 leche..."
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                />
              </div>

              <div
                style={{
                  fontSize: 12,
                  color: '#0F766E',
                  background: '#F0FDFA',
                  padding: '8px 10px',
                  borderRadius: 10,
                  marginBottom: 14,
                }}
              >
                Se anotará como fiado por <strong>👤 {activeUserName}</strong>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn-primary-xl"
                style={{ width: '100%' }}
              >
                {saving ? 'Guardando...' : 'Guardar fiado'}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
