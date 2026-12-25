import type {
  Category,
  ClienteFiado,
  Fiado,
  FiadoEstado,
  PriceHistoryItem,
  Product,
  Shortage,
  ShortageStatus,
  ShortageUrgency,
  StoreNotification,
  User,
} from '../types';

let activeUserId: number | null = null;

export function setActiveUserId(userId: number | null): void {
  activeUserId = userId;
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (activeUserId) {
    headers.set('X-User-Id', String(activeUserId));
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  getHealth: () =>
    request<{ ok: boolean; storeName: string; currencySymbol: string }>('/api/health'),

  getUsers: () => request<{ users: User[] }>('/api/users'),

  getCategories: () => request<{ categories: Category[] }>('/api/categories'),

  createCategory: (payload: { name: string; icon?: string; color?: string }) =>
    request<{ category: Category }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getProducts: (params?: { q?: string; categoryId?: number | null }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.categoryId) qs.set('category_id', String(params.categoryId));
    return request<{ products: Product[] }>(`/api/products?${qs.toString()}`);
  },

  createProduct: (formData: FormData) =>
    request<{ product: Product }>('/api/products', {
      method: 'POST',
      body: formData,
    }),

  updateProduct: (id: number, formData: FormData) =>
    request<{ product: Product }>(`/api/products/${id}`, {
      method: 'PUT',
      body: formData,
    }),

  deleteProduct: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/products/${id}`, {
      method: 'DELETE',
    }),

  getPriceHistory: (productId: number) =>
    request<{ price_history: PriceHistoryItem[] }>(`/api/products/${productId}/price-history`),

  updateProductPrice: (
    productId: number,
    payload: {
      newPrice?: number;
      newBoxPrice?: number | null;
      boxLabel?: string | null;
      reason?: string;
    }
  ) =>
    request<{
      changed: boolean;
      product: Product;
      priceHistory: PriceHistoryItem | null;
      notification: StoreNotification | null;
    }>(`/api/products/${productId}/price`, {
      method: 'PATCH',
      body: JSON.stringify({
        new_price: payload.newPrice,
        new_box_price: payload.newBoxPrice,
        box_label: payload.boxLabel ?? null,
        reason: payload.reason || null,
      }),
    }),

  getShortages: (status: ShortageStatus | 'all' = 'pendiente') =>
    request<{ shortages: Shortage[]; counts: Record<ShortageStatus, number> }>(
      `/api/shortages?status=${status}`
    ),

  createShortageExisting: (payload: {
    product_id: number;
    urgency: ShortageUrgency;
    suggested_qty?: string;
    note?: string;
  }) =>
    request<{ shortage: Shortage }>('/api/shortages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createShortageWithNewProduct: (formData: FormData) =>
    request<{ shortage: Shortage }>('/api/shortages', {
      method: 'POST',
      body: formData,
    }),

  updateShortageStatus: (id: number, status: ShortageStatus) =>
    request<{ shortage: Shortage }>(`/api/shortages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteShortage: (id: number) =>
    request<{ deleted: boolean }>(`/api/shortages/${id}`, {
      method: 'DELETE',
    }),

  getWhatsAppText: (status: ShortageStatus = 'pendiente') =>
    request<{ text: string; count: number }>(`/api/shortages/whatsapp-text?status=${status}`),

  getNotifications: () =>
    request<{ notifications: StoreNotification[]; unread_count: number }>('/api/notifications'),

  markNotificationRead: (notificationId: number) =>
    request<{ ok: boolean }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ notification_id: notificationId }),
    }),

  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ all: true }),
    }),

  getClientesFiado: (q = '') => {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request<{ clientes: ClienteFiado[] }>(`/api/fiados/clientes${qs}`);
  },

  getFiados: (estado: FiadoEstado = 'PENDIENTE', q = '') => {
    const qs = new URLSearchParams({ estado });
    if (q.trim()) qs.set('q', q.trim());
    return request<{
      fiados: Fiado[];
      counts: Record<FiadoEstado, number>;
      total_pendiente: number;
    }>(`/api/fiados?${qs.toString()}`);
  },

  createFiado: (payload: {
    cliente_id?: number;
    nuevo_cliente?: { nombre: string; referencia?: string };
    monto_total: number;
    descripcion: string;
  }) =>
    request<{ fiado: Fiado }>('/api/fiados', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFiadoEstado: (id: number, estado: FiadoEstado) =>
    request<{ fiado: Fiado }>(`/api/fiados/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    }),

  deleteFiado: (id: number) =>
    request<{ deleted: boolean }>(`/api/fiados/${id}`, {
      method: 'DELETE',
    }),
};
