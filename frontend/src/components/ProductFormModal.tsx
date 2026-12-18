import { Camera, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { Category, Product } from '../types';

interface ProductFormModalProps {
  categories: Category[];
  currencySymbol: string;
  product?: Product | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ProductFormModal({
  categories,
  currencySymbol,
  product = null,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const isEditing = Boolean(product);
  const [name, setName] = useState(product?.name ?? '');
  const [categoryId, setCategoryId] = useState(
    product?.category_id
      ? String(product.category_id)
      : categories[0]
      ? String(categories[0].id)
      : ''
  );
  const [price, setPrice] = useState(product ? String(product.current_price.toFixed(2)) : '');
  const [unit, setUnit] = useState(product?.unit ?? 'unidad');
  const [brand, setBrand] = useState(product?.brand ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(product?.image_url ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(file: File | null) {
    setImageFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  }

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
          <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Vista previa"
                className="thumb"
                style={{ width: 76, height: 76 }}
              />
            ) : (
              <div className="thumb" style={{ width: 76, height: 76 }}>
                📷
              </div>
            )}
            <label className="btn-secondary" style={{ flex: 1 }}>
              <Camera size={18} />
              {imageFile ? 'Cambiar foto' : 'Tomar foto / subir imagen'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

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
              <label>Categoría</label>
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
                <label>Precio inicial ({currencySymbol})</label>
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
        </form>
      </div>
    </div>
  );
}
