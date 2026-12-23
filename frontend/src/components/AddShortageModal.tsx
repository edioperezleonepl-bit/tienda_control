import { PlusCircle, Search, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { Category, Product, ShortageUrgency } from '../types';
import { resolveDefaultCategoryId } from '../utils/categoryDefaults';
import { CategoryFormModal } from './CategoryFormModal';
import { PhotoPickerWithAdjust } from './PhotoPickerWithAdjust';
import { ProductAvatar } from './ProductAvatar';

interface AddShortageModalProps {
  categories: Category[];
  currencySymbol: string;
  initialProduct?: Product | null;
  defaultCategoryId?: number | null;
  onClose: () => void;
  onCreated: () => void;
  onCategoryCreated?: (category: Category) => void;
}

const QUICK_QUANTITIES = ['1 caja', '1 bulto', '6 u.', '12 u.', 'Surtido'];

export function AddShortageModal({
  categories,
  currencySymbol,
  initialProduct = null,
  defaultCategoryId = null,
  onClose,
  onCreated,
  onCategoryCreated,
}: AddShortageModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(initialProduct);
  const [createMode, setCreateMode] = useState(false);

  // Campos de faltante
  const [urgency, setUrgency] = useState<ShortageUrgency>('normal');
  const [suggestedQty, setSuggestedQty] = useState('');
  const [note, setNote] = useState('');

  // Campos para crear producto nuevo al vuelo
  const [newName, setNewName] = useState('');
  const [newCategoryId, setNewCategoryId] = useState<string>(
    resolveDefaultCategoryId(categories, defaultCategoryId)
  );
  const [newPrice, setNewPrice] = useState('');
  const [newBoxPrice, setNewBoxPrice] = useState('');
  const [newUnit, setNewUnit] = useState('unidad');
  const [newImage, setNewImage] = useState<File | null>(null);
  const [showNewCategory, setShowNewCategory] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedProduct || createMode) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api.getProducts({ q: query });
        if (active) setResults(res.products.slice(0, 12));
      } catch {
        // Silencioso en búsqueda rápida
      }
    }, 140);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, selectedProduct, createMode]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (selectedProduct) {
        await api.createShortageExisting({
          product_id: selectedProduct.id,
          urgency,
          suggested_qty: suggestedQty.trim() || undefined,
          note: note.trim() || undefined,
        });
      } else if (createMode) {
        if (!newName.trim()) {
          throw new Error('Escribe el nombre del nuevo producto.');
        }
        const fd = new FormData();
        fd.append(
          'new_product',
          JSON.stringify({
            name: newName.trim(),
            category_id: newCategoryId ? Number(newCategoryId) : null,
            current_price: newPrice ? Number(newPrice) : 0,
            box_price: newBoxPrice.trim() ? Number(newBoxPrice) : null,
            unit: newUnit.trim() || 'unidad',
          })
        );
        fd.append('urgency', urgency);
        if (suggestedQty.trim()) fd.append('suggested_qty', suggestedQty.trim());
        if (note.trim()) fd.append('note', note.trim());
        if (newImage) fd.append('image', newImage);

        await api.createShortageWithNewProduct(fd);
      } else {
        throw new Error('Selecciona un producto o crea uno nuevo.');
      }

      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el faltante');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Añadir producto faltante</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          {!selectedProduct && !createMode && (
            <>
              <div className="search-bar">
                <Search size={18} className="search-icon" />
                <input
                  autoFocus
                  type="search"
                  className="search-input"
                  placeholder="Busca leche, pan, soda, chinelas..."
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
                  setNewName(query);
                }}
              >
                <PlusCircle size={18} />
                Crear producto nuevo{query.trim() ? `: "${query.trim()}"` : ''}
              </button>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
                {results.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => setSelectedProduct(prod)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: 8,
                      borderRadius: 12,
                      border: '1px solid #E5E7EB',
                      background: '#FFFFFF',
                      textAlign: 'left',
                    }}
                  >
                    <ProductAvatar
                      imageUrl={prod.image_url}
                      name={prod.name}
                      icon={prod.category_icon}
                      color={prod.category_color}
                      size={48}
                      zoomable={false}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>{prod.name}</div>
                      <div style={{ fontSize: 12, color: '#6B7280' }}>
                        {prod.category_name || 'Sin categoría'} · {currencySymbol}
                        {prod.current_price.toFixed(2)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {selectedProduct && (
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ProductAvatar
                  imageUrl={selectedProduct.image_url}
                  name={selectedProduct.name}
                  icon={selectedProduct.category_icon}
                  color={selectedProduct.category_color}
                  size={48}
                />
                <div>
                  <div style={{ fontWeight: 800 }}>{selectedProduct.name}</div>
                  <div style={{ fontSize: 12, color: '#0F766E' }}>
                    Precio actual: {currencySymbol}
                    {selectedProduct.current_price.toFixed(2)}
                  </div>
                </div>
              </div>
              {!initialProduct && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
                  onClick={() => setSelectedProduct(null)}
                >
                  Cambiar
                </button>
              )}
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
                <strong style={{ fontSize: 14 }}>Nuevo producto al catálogo</strong>
                <button
                  type="button"
                  onClick={() => setCreateMode(false)}
                  style={{ border: 'none', background: 'transparent', color: '#0F766E', fontWeight: 700 }}
                >
                  ← Buscar existente
                </button>
              </div>

              <div className="field">
                <label>Nombre del producto *</label>
                <input
                  required
                  className="input"
                  placeholder="Ej. Chinelas deportivas negro"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ marginBottom: 5 }}>Categoría</label>
                    <button
                      type="button"
                      onClick={() => setShowNewCategory(true)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#0F766E',
                        fontWeight: 700,
                        fontSize: 12,
                        padding: 0,
                        marginBottom: 5,
                      }}
                    >
                      + Nueva
                    </button>
                  </div>
                  <select
                    className="input"
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Precio ({currencySymbol})</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input"
                    placeholder="0.00"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field">
                  <label>Precio por caja (opcional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input"
                    placeholder="Vacío = solo unidad"
                    value={newBoxPrice}
                    onChange={(e) => setNewBoxPrice(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Unidad</label>
                  <input
                    className="input"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="unidad, par, litro..."
                  />
                </div>
              </div>

              <PhotoPickerWithAdjust
                onFileReady={setNewImage}
                onError={setError}
              />
            </div>
          )}

          {(selectedProduct || createMode) && (
            <>
              <div className="field">
                <label>Urgencia</label>
                <div className="segmented" style={{ marginBottom: 0 }}>
                  {(['normal', 'alta', 'urgente'] as ShortageUrgency[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      className={`segmented-btn ${urgency === u ? 'active' : ''}`}
                      onClick={() => setUrgency(u)}
                    >
                      {u === 'urgente' ? '🔴 Urgente' : u === 'alta' ? '🟠 Alta' : 'Normal'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Cantidad sugerida a pedir (opcional)</label>
                <input
                  className="input"
                  placeholder="Ej. 2 cajas, 6 pares, 12 unidades..."
                  value={suggestedQty}
                  onChange={(e) => setSuggestedQty(e.target.value)}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {QUICK_QUANTITIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="chip"
                      style={{ minHeight: 30, fontSize: 12 }}
                      onClick={() => setSuggestedQty(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Nota corta (opcional)</label>
                <input
                  className="input"
                  placeholder="Ej. pedir al proveedor, talla 38/39..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary-xl"
                style={{ width: '100%' }}
              >
                {submitting ? 'Guardando...' : 'Guardar faltante'}
              </button>
            </>
          )}
        </form>
      </div>

      {showNewCategory && (
        <CategoryFormModal
          onClose={() => setShowNewCategory(false)}
          onCreated={(cat) => {
            setShowNewCategory(false);
            setNewCategoryId(String(cat.id));
            onCategoryCreated?.(cat);
          }}
        />
      )}
    </div>
  );
}
