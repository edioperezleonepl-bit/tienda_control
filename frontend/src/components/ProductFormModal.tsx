import { Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { Category, Product } from '../types';
import { resolveDefaultCategoryId } from '../utils/categoryDefaults';
import { CategoryFormModal } from './CategoryFormModal';
import { PhotoPickerWithAdjust } from './PhotoPickerWithAdjust';

interface ProductFormModalProps {
  categories: Category[];
  currencySymbol: string;
  product?: Product | null;
  defaultCategoryId?: number | null;
  onClose: () => void;
  onSaved: () => void;
  onCategoryCreated?: (category: Category) => void;
}

export function ProductFormModal({
  categories,
  currencySymbol,
  product = null,
  defaultCategoryId = null,
  onClose,
  onSaved,
  onCategoryCreated,
}: ProductFormModalProps) {
  const isEditing = Boolean(product);
  const [name, setName] = useState(product?.name ?? '');
  const [categoryId, setCategoryId] = useState(
    product?.category_id
      ? String(product.category_id)
      : resolveDefaultCategoryId(categories, defaultCategoryId)
  );
  const [price, setPrice] = useState(product ? String(product.current_price.toFixed(2)) : '');
  const [boxPrice, setBoxPrice] = useState(
    product?.box_price !== null && product?.box_price !== undefined
      ? String(product.box_price.toFixed(2))
      : ''
  );
  const [boxLabel, setBoxLabel] = useState(product?.box_label ?? '');
  const [unit, setUnit] = useState(product?.unit ?? 'unidad');
  const [brand, setBrand] = useState(product?.brand ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre del producto es obligatorio.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', name.trim());
      if (categoryId) fd.append('category_id', categoryId);
      if (!isEditing) {
        fd.append('current_price', price ? String(Number(price)) : '0');
      }
      fd.append('box_price', boxPrice.trim() ? String(Number(boxPrice)) : '');
      fd.append('box_label', boxLabel.trim());
      fd.append('unit', unit.trim() || 'unidad');
      fd.append('brand', brand.trim());
      if (imageFile) fd.append('image', imageFile);

      if (isEditing && product) {
        await api.updateProduct(product.id, fd);
      } else {
        await api.createProduct(fd);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el producto');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!product) return;
    setError(null);
    setSaving(true);
    try {
      await api.deleteProduct(product.id);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el producto');
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{isEditing ? 'Editar producto' : 'Nuevo producto'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <PhotoPickerWithAdjust
            initialPreviewUrl={product?.image_url ?? null}
            onFileReady={setImageFile}
            onError={setError}
          />

          <div className="field">
            <label>Nombre *</label>
            <input
              autoFocus
              required
              className="input"
              placeholder="Ej. Chinelas deportivas negro"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            {!isEditing ? (
              <div className="field">
                <label>Precio por unidad ({currencySymbol})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input tabular"
                  placeholder="0.00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
            ) : (
              <div className="field">
                <label>Unidad</label>
                <input
                  className="input"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                />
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
                value={boxPrice}
                onChange={(e) => setBoxPrice(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Detalle de caja (opcional)</label>
              <input
                className="input"
                placeholder="Ej. Caja 12u, Fardo..."
                value={boxLabel}
                onChange={(e) => setBoxLabel(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {!isEditing && (
              <div className="field">
                <label>Unidad</label>
                <input
                  className="input"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="unidad, kg, par..."
                />
              </div>
            )}
            <div className="field" style={{ gridColumn: isEditing ? '1 / -1' : undefined }}>
              <label>Marca / detalle (opcional)</label>
              <input
                className="input"
                placeholder="Ej. Pil, Coca-Cola, talla 38..."
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary-xl"
            style={{ width: '100%' }}
          >
            {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
          </button>

          {isEditing && product && (
            <div style={{ marginTop: 12 }}>
              {!confirmDelete ? (
                <button
                  type="button"
                  disabled={saving}
                  className="btn-secondary"
                  style={{
                    width: '100%',
                    borderColor: '#FECACA',
                    color: '#DC2626',
                    background: '#FEF2F2',
                  }}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={17} />
                  Eliminar producto
                </button>
              ) : (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    border: '1px solid #FECACA',
                    background: '#FEF2F2',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#991B1B', textAlign: 'center' }}>
                    ¿Eliminar “{product.name}” del catálogo y su historial?
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      disabled={saving}
                      className="btn-secondary"
                      style={{ flex: 1, minHeight: 40 }}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      className="btn-action"
                      style={{
                        flex: 1,
                        minHeight: 40,
                        background: '#DC2626',
                        borderColor: '#DC2626',
                        color: '#FFFFFF',
                      }}
                      onClick={handleDelete}
                    >
                      Sí, eliminar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      </div>

      {showNewCategory && (
        <CategoryFormModal
          onClose={() => setShowNewCategory(false)}
          onCreated={(cat) => {
            setShowNewCategory(false);
            setCategoryId(String(cat.id));
            onCategoryCreated?.(cat);
          }}
        />
      )}
    </div>
  );
}
