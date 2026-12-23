import { DollarSign, Pencil, Plus, Search, ShoppingBag, Sparkles } from 'lucide-react';
import type { Category, Product } from '../types';
import { ProductAvatar } from './ProductAvatar';

interface CatalogViewProps {
  products: Product[];
  categories: Category[];
  searchQuery: string;
  selectedCategoryId: number | null;
  currencySymbol: string;
  loading: boolean;
  canBatchAdjust?: boolean;
  onSearchChange: (q: string) => void;
  onCategoryChange: (categoryId: number | null) => void;
  onOpenNewProduct: () => void;
  onOpenNewCategory: () => void;
  onOpenBatchAdjust: () => void;
  onEditProduct: (product: Product) => void;
  onOpenUpdatePrice: (product: Product) => void;
  onQuickAddShortage: (product: Product) => void;
}

export function CatalogView({
  products,
  categories,
  searchQuery,
  selectedCategoryId,
  currencySymbol,
  loading,
  canBatchAdjust = false,
  onSearchChange,
  onCategoryChange,
  onOpenNewProduct,
  onOpenNewCategory,
  onOpenBatchAdjust,
  onEditProduct,
  onOpenUpdatePrice,
  onQuickAddShortage,
}: CatalogViewProps) {
  return (
    <section>
      <div className="hero-actions">
        <div className="search-bar" style={{ flex: '1 1 260px', marginBottom: 0 }}>
          <Search size={18} className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Consultar precio: busca leche, soda, chinelas..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <button type="button" className="btn-secondary" onClick={onOpenNewProduct}>
          <Plus size={18} />
          Nuevo producto
        </button>

        {canBatchAdjust && products.some((p) => p.image_url && !p.image_adjusted) && (
          <button
            type="button"
            className="btn-secondary"
            style={{ borderColor: '#0F766E', color: '#0F766E' }}
            onClick={onOpenBatchAdjust}
            title="Recortar fondo blanco y centrar todas las fotos pendientes"
          >
            <Sparkles size={18} />
            Ajustar fotos
          </button>
        )}
      </div>

      <div className="chips-scroll" aria-label="Filtrar por categoría">
        <button
          type="button"
          className={`chip ${selectedCategoryId === null ? 'active' : ''}`}
          onClick={() => onCategoryChange(null)}
        >
          Todos
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`chip ${selectedCategoryId === cat.id ? 'active' : ''}`}
            onClick={() => onCategoryChange(cat.id)}
          >
            {cat.icon} {cat.name}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          style={{ borderStyle: 'dashed', color: '#0F766E' }}
          onClick={onOpenNewCategory}
        >
          + Categoría
        </button>
      </div>

      {loading ? (
        <div className="empty-state">Buscando en catálogo...</div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <div style={{ fontWeight: 800, marginBottom: 4 }}>No se encontraron productos</div>
          <div style={{ fontSize: 13 }}>
            Prueba otra palabra o pulsa <strong>+ Nuevo producto</strong> para agregarlo.
          </div>
        </div>
      ) : (
        <div className="cards-grid catalog-grid">
          {products.map((prod) => (
            <article key={prod.id} className="card">
              <div className="card-row">
                <ProductAvatar
                  imageUrl={prod.image_url}
                  name={prod.name}
                  icon={prod.category_icon}
                  color={prod.category_color}
                  size={74}
                />

                <div className="card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <h3 className="card-title">{prod.name}</h3>
                    <button
                      type="button"
                      aria-label={`Editar ${prod.name}`}
                      onClick={() => onEditProduct(prod)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#6B7280',
                        padding: 4,
                        flexShrink: 0,
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>

                  <div className="card-meta">
                    {prod.category_name || 'General'}
                    {prod.brand ? ` · ${prod.brand}` : ''} · {prod.unit}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 10px', marginTop: 4 }}>
                    <div className="price-big tabular" style={{ marginTop: 0 }}>
                      {currencySymbol}
                      {prod.current_price.toFixed(2)}
                    </div>
                    {prod.box_price !== null && prod.box_price !== undefined && (
                      <span
                        className="tabular"
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: '#0369A1',
                          background: '#E0F2FE',
                          padding: '2px 8px',
                          borderRadius: 8,
                        }}
                      >
                        📦 {prod.box_label || 'Caja'}: {currencySymbol}
                        {prod.box_price.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="card-actions">
                <button
                  type="button"
                  className="btn-action primary"
                  onClick={() => onOpenUpdatePrice(prod)}
                >
                  <DollarSign size={16} />
                  Cambiar precio
                </button>
                <button
                  type="button"
                  className="btn-action"
                  onClick={() => onQuickAddShortage(prod)}
                >
                  <ShoppingBag size={16} />+ Faltante
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
