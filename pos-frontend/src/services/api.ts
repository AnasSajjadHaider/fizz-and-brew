const API_BASE = '/api';

export function getAuthToken(): string | null {
  return localStorage.getItem('fb_token');
}

export function setAuthToken(token: string) {
  localStorage.setItem('fb_token', token);
}

export function removeAuthToken() {
  localStorage.removeItem('fb_token');
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401 && !endpoint.includes('/auth/login')) {
      removeAuthToken();
      localStorage.removeItem('fb_user');
      window.dispatchEvent(new CustomEvent('fb_session_expired', { detail: data.error }));
    }
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

export const api = {
  // Auth
  login: (credentials: { username: string; password: string }) =>
    request<{ token: string; user: any; activeShift: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),

  verifyAdminPassword: (adminPassword: string) =>
    request<{ verified: boolean; adminUserId?: string; adminName?: string }>('/auth/verify-admin-password', {
      method: 'POST',
      body: JSON.stringify({ adminPassword }),
    }),

  // Shifts
  openShift: (payload: { openingFloat: number; notes?: string }) =>
    request<{ shift: any; activeShift?: any }>('/shifts/open', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getActiveShift: () => request<{ activeShift: any }>('/shifts/active'),

  recordCashMovement: (payload: { type: 'CASH_IN' | 'CASH_OUT'; amount: number; reason: string }) =>
    request<{ movement: any }>('/shifts/cash-movement', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  closeShift: (payload: { countedCash: number; notes?: string }) =>
    request<{ summary: any }>('/shifts/close', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Menu & Inventory
  getMenu: () => request<{ categories: any[] }>('/menu'),
  getTables: () => request<{ success: boolean; tables: Array<{ id: string; name: string; label: string; capacity: number; sortOrder: number }> }>('/tables'),

  toggleAvailability: (payload: { targetType: 'PRODUCT' | 'VARIANT'; targetId: string; isAvailable: boolean }) =>
    request<{ success: boolean }>('/menu/availability', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getInventory: () => request<{ ingredients: any[] }>('/inventory'),

  // Orders
  createOrder: (payload: any) =>
    request<{ order: any }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  punchOrder: (id: string) =>
    request<{ order: any; message: string }>(`/orders/${id}/punch`, {
      method: 'POST',
    }),

  collectPayment: (id: string, payload: any) =>
    request<{ success: boolean; order: any }>(`/orders/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelOrder: (id: string, payload: { reason: string; adminPassword: string }) =>
    request<{ success: boolean; order: any }>(`/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getActiveOrders: () => request<{ orders: any[] }>('/orders/active'),

  getOrders: (params?: { page?: number; limit?: number; search?: string; status?: string; date?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.date) qs.set('date', params.date);
    const query = qs.toString();
    return request<{
      orders: any[];
      pagination: { total: number; page: number; limit: number; totalPages: number };
    }>(`/orders${query ? `?${query}` : ''}`);
  },

  getOrderKOTPrint: (id: string, width: 80 | 58 = 80) =>
    request<{ success: boolean; width: number; text: string; escposBase64: string; printData: any }>(
      `/orders/${id}/escpos/kot?width=${width}`
    ),

  getOrderReceiptPrint: (id: string, width: 80 | 58 = 80) =>
    request<{ success: boolean; width: number; text: string; escposBase64: string; printData: any }>(
      `/orders/${id}/escpos/receipt?width=${width}`
    ),
};

