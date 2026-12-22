import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { Category } from '../types';

interface CategoryFormModalProps {
  onClose: () => void;
  onCreated: (category: Category) => void;
}

const QUICK_ICONS = ['📦', '🍬', '🍎', '🥩', '🧀', '🥖', '🥤', '🍺', '🧴', '🧹', '🩴', '👕', '🔧'];
const QUICK_COLORS = ['#0F766E', '#0284C7', '#DC2626', '#D97706', '#7C3AED', '#2563EB', '#475569'];

export function CategoryFormModal({ onClose, onCreated }: CategoryFormModalProps) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📦');
  const [color, setColor] = useState('#0F766E');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Escribe el nombre de la categoría.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const res = await api.createCategory({
        name: name.trim(),
        icon: icon.trim() || '📦',
        color,
      });
      onCreated(res.category);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la categoría');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" style={{ zIndex: 75 }} onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Nueva categoría</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Nombre de la categoría *</label>
            <input
              autoFocus
              required
              maxLength={60}
              className="input"
              placeholder="Ej. Golosinas, Ferretería, Frutas..."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Ícono rápido</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {QUICK_ICONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setIcon(emoji)}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    fontSize: 20,
                    border: icon === emoji ? '2px solid #0F766E' : '1px solid #E5E7EB',
                    background: icon === emoji ? '#CCFBF1' : '#FFFFFF',
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Color</label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {QUICK_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => setColor(c)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    background: c,
                    border: color === c ? '3px solid #111827' : '2px solid #FFFFFF',
                    boxShadow: '0 0 0 1px #CBD5E1',
                  }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary-xl"
            style={{ width: '100%' }}
          >
            {saving ? 'Guardando...' : 'Crear categoría'}
          </button>
        </form>
      </div>
    </div>
  );
}
