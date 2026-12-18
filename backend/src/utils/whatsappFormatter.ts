export type ShortageUrgency = 'normal' | 'alta' | 'urgente';

export interface WhatsAppShortageItem {
  productName: string;
  brand?: string | null;
  categoryName?: string | null;
  urgency: ShortageUrgency;
  suggestedQty?: string | null;
  note?: string | null;
}

export interface FormatWhatsAppOptions {
  storeName?: string;
  date?: Date;
}

const URGENCY_ORDER: ShortageUrgency[] = ['urgente', 'alta', 'normal'];

const URGENCY_LABELS: Record<ShortageUrgency, string> = {
  urgente: '🔴 URGENTE',
  alta: '🟠 ALTA',
  normal: '⚪ NORMAL',
};

/**
 * Formatea una lista de productos faltantes en texto limpio y escaneable para WhatsApp,
 * agrupado por urgencia para enviarlo directo al proveedor o al encargado de compras.
 */
export function formatShortagesForWhatsApp(
  items: WhatsAppShortageItem[],
  options: FormatWhatsAppOptions = {}
): string {
  const storeName = options.storeName ?? 'Mi Tienda';
  const date = options.date ?? new Date();
  const dateLabel = date.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  if (items.length === 0) {
    return `🛒 *Lista de pedido — ${storeName}* (${dateLabel})\n\nNo hay productos pendientes por pedir.`;
  }

  const lines: string[] = [
    `🛒 *LISTA DE PEDIDO — ${storeName}*`,
    `📅 Fecha: ${dateLabel} | Total: ${items.length} ${items.length === 1 ? 'producto' : 'productos'}`,
  ];

  for (const level of URGENCY_ORDER) {
    const group = items.filter((item) => item.urgency === level);
    if (group.length === 0) continue;

    lines.push('');
    lines.push(`*${URGENCY_LABELS[level]}*`);

    for (const item of group) {
      const qtyPart = item.suggestedQty?.trim() ? ` — Pedir: *${item.suggestedQty.trim()}*` : '';
      const brandPart = item.brand?.trim() ? ` (${item.brand.trim()})` : '';
      let line = `• ${item.productName.trim()}${brandPart}${qtyPart}`;
      if (item.note?.trim()) {
        line += `\n  ↳ _${item.note.trim()}_`;
      }
      lines.push(line);
    }
  }

  return lines.join('\n');
}
