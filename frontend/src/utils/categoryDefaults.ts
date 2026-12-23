import type { Category } from '../types';

/**
 * Determina la categoría inicial al crear un producto:
 * 1. Usa la categoría que el usuario tiene filtrada actualmente (si existe).
 * 2. Si estaba en "Todos" (null), selecciona "Varios" por defecto.
 * 3. Como último recurso, usa la primera categoría disponible.
 */
export function resolveDefaultCategoryId(
  categories: Category[],
  preferredCategoryId?: number | null
): string {
  if (preferredCategoryId) {
    const matched = categories.find((c) => c.id === preferredCategoryId);
    if (matched) return String(matched.id);
  }

  const varios = categories.find((c) => c.name.trim().toLowerCase() === 'varios');
  if (varios) return String(varios.id);

  return categories[0] ? String(categories[0].id) : '';
}
