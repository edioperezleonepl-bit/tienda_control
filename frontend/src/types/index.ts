export type UserRole = 'dueno' | 'encargado' | 'vendedor';
export type ShortageStatus = 'pendiente' | 'pedido' | 'resuelto';
export type ShortageUrgency = 'normal' | 'alta' | 'urgente';
export type FiadoEstado = 'PENDIENTE' | 'PAGADO';

export interface User {
  id: number;
  name: string;
  role: UserRole;
}

export interface Category {
  id: number;
  name: string;
  icon: string;
  color: string;
  product_count?: number;
}

export interface Product {
  id: number;
  name: string;
  category_id: number | null;
  current_price: number;
  box_price: number | null;
  box_label: string | null;
  unit: string;
  brand: string | null;
  image_url: string | null;
  image_adjusted?: boolean;
  active: boolean;
  category_name?: string | null;
  category_icon?: string | null;
  category_color?: string | null;
  updated_by_name?: string | null;
  updated_at: string;
}

export interface Shortage {
  id: number;
  product_id: number;
  status: ShortageStatus;
  urgency: ShortageUrgency;
  suggested_qty: string | null;
  note: string | null;
  created_at: string;
  ordered_at: string | null;
  resolved_at: string | null;
  product_name: string;
  current_price: number;
  product_unit: string;
  product_brand: string | null;
  product_image_url: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  reported_by_name: string | null;
  updated_by_name: string | null;
}

export interface PriceHistoryItem {
  id: number;
  product_id: number;
  old_price: number;
  new_price: number;
  price_type?: 'unit' | 'box';
  reason: string | null;
  changed_by_name: string | null;
  changed_at: string;
}

export interface StoreNotification {
  id: number;
  type: 'price_changed' | 'shortage_urgent' | 'system';
  product_id: number | null;
  title: string;
  body: string;
  metadata: {
    product_name?: string;
    old_price?: number;
    new_price?: number;
    only_box?: boolean;
    diff?: number;
    percent_change?: number | null;
    changed_by_name?: string;
    reason?: string | null;
  };
  created_by_name: string | null;
  product_image_url: string | null;
  current_price: number | null;
  is_read: boolean;
  created_at: string;
}

export interface ClienteFiado {
  id: number;
  nombre: string;
  referencia: string | null;
  deuda_total: number;
  pendientes_count: number;
  creado_en: string;
}

export interface Fiado {
  id: number;
  cliente_id: number;
  monto_total: number;
  saldo_pendiente: number;
  descripcion: string;
  estado: FiadoEstado;
  creado_por: number | null;
  pagado_por: number | null;
  fecha_fiado: string;
  fecha_pago: string | null;
  cliente_nombre: string;
  cliente_referencia: string | null;
  creado_por_name: string | null;
  pagado_por_name: string | null;
}
