const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:5000/api' : '/api';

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

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !endpoint.includes('/auth/login')) {
      removeAuthToken();
      localStorage.removeItem('fb_user');
      window.dispatchEvent(new CustomEvent('fb_session_expired', { detail: data?.error }));
    }
    const err = new Error(data?.error || `Request failed (HTTP ${res.status})`) as Error & {
      status?: number;
      data?: any;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }

  if (data === null) {
    throw new Error('Invalid non-JSON response from server');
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

  getActiveShift: (sinceVersion?: number) =>
    request<{ activeShift?: any; unchanged?: boolean; version?: number }>(
      sinceVersion !== undefined ? `/shifts/active?sinceVersion=${sinceVersion}` : '/shifts/active'
    ),

  recordCashMovement: (payload: { type: 'CASH_IN' | 'CASH_OUT'; amount: number; reason: string }) =>
    request<{ movement: any; activeShift?: any }>('/shifts/cash-movement', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  closeShift: (payload: { countedCash: number; notes?: string; force?: boolean }) =>
    request<{ summary: any }>('/shifts/close', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Menu & Inventory
  getMenu: () => request<{ categories: any[] }>('/menu'),
  getTables: () => request<{ success: boolean; tables: Array<{ id: string; name: string; label: string; capacity: number; sortOrder: number }> }>('/tables'),
  getTaxConfig: () =>
    request<{
      config: {
        id: string;
        isEnabled: boolean;
        cashRate: number;
        cardRate: number;
        taxLabel: string;
      };
    }>('/tax/config'),
  lookupCustomerByPhone: (phone: string) =>
    request<{
      customer: {
        id: string;
        name: string | null;
        phone: string | null;
        totalVisits: number;
        loyaltyPoints: number;
        rewardsRedeemed: number;
      } | null;
      config: {
        id: string;
        targetOrders: number;
        prizeName: string;
        isEnabled: boolean;
      };
      isRewardOrder: boolean;
    }>(`/customers/lookup?phone=${encodeURIComponent(phone)}`),
  searchCustomers: (query: string) =>
    request<{
      totalCustomers: number;
      targetOrders: number;
      prizeName: string;
      customers: Array<{
        id: string;
        name: string | null;
        phone: string | null;
        totalVisits: number;
        loyaltyPoints: number;
        rewardsRedeemed: number;
      }>;
    }>(`/customers?search=${encodeURIComponent(query)}&lite=1`),
  getActivePromotions: () =>
    request<{
      promotions: Array<{
        id: string;
        name: string;
        code?: string | null;
        type: 'PERCENTAGE' | 'FIXED_AMOUNT';
        value: number;
        minOrderAmount: number;
        isActive: boolean;
      }>;
    }>('/promotions?activeOnly=true'),

  toggleAvailability: (payload: { targetType: 'PRODUCT' | 'VARIANT'; targetId: string; isAvailable: boolean }) =>
    request<{ success: boolean }>('/menu/availability', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getInventory: () =>
    request<{
      ingredients: any[];
      units?: Array<{ id: string; name: string; symbol: string }>;
      suppliers?: Array<{ id: string; name: string; phone?: string | null }>;
    }>('/inventory'),
  createIngredient: (payload: {
    name: string;
    sku: string;
    type: 'RAW_MATERIAL' | 'PACKAGING' | 'READY_GOOD';
    baseUnitId: string;
    supplierId?: string | null;
    currentStock: number;
    lowStockThreshold: number;
    costPerBaseUnit: number;
  }) =>
    request<{ success: boolean; ingredient: any }>('/admin/inventory/ingredients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteIngredient: (ingredientId: string, adminPassword: string) =>
    request<{ success: boolean; message: string }>(`/admin/inventory/ingredients/${ingredientId}`, {
      method: 'DELETE',
      body: JSON.stringify({ adminPassword }),
    }),
  getIngredientLogs: (ingredientId: string) =>
    request<{
      logs: Array<{
        id: string;
        type: 'RESTOCK' | 'ADJUSTMENT' | 'WASTAGE';
        quantityDelta: number;
        unitCost: number | null;
        reason: string | null;
        supplierName: string | null;
        userName: string;
        createdAt: string;
      }>;
    }>(`/admin/inventory/${ingredientId}/logs`),
  getSuppliers: () =>
    request<{
      suppliers: Array<{
        id: string;
        name: string;
        phone?: string | null;
        email?: string | null;
        address?: string | null;
        createdAt?: string;
        linkedItems?: Array<{
          id: string;
          name: string;
          sku: string;
          unit: string;
          currentStock: number;
        }>;
        purchasesCount?: number;
        totalSpent?: number;
        lastPurchaseAt?: string | null;
        purchases?: Array<{
          id: string;
          type: string;
          ingredientName: string;
          unit: string;
          quantityDelta: number;
          unitCost: number | null;
          totalCost: number | null;
          reason: string | null;
          userName: string;
          createdAt: string;
        }>;
        _count?: { ingredients: number };
      }>;
    }>('/admin/suppliers'),
  createSupplier: (payload: { name: string; phone?: string; email?: string; address?: string }) =>
    request<{ success: boolean; supplier: any }>('/admin/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getVariantRecipe: (variantId: string) =>
    request<{
      recipe: {
        id: string;
        productVariantId: string;
        items: Array<{
          id: string;
          ingredientId: string;
          quantityRequired: number;
          skipOnDineIn: boolean;
          ingredientName: string;
          ingredientType: string;
          unit: string;
          costPerUnit: number;
        }>;
      } | null;
    }>(`/admin/recipes/${variantId}`),
  upsertVariantRecipe: (
    variantId: string,
    items: Array<{ ingredientId: string; quantityRequired: number; skipOnDineIn?: boolean }>
  ) =>
    request<{ success: boolean; recipeId: string; itemsCount: number }>(`/admin/recipes/${variantId}`, {
      method: 'PUT',
      body: JSON.stringify({ items }),
    }),

  // Orders
  createOrder: (payload: any) =>
    request<{ order: any; loyalty?: any; deductions?: Record<string, number> }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  punchOrder: (id: string) =>
    request<{ order: any; message: string }>(`/orders/${id}/punch`, {
      method: 'POST',
    }),

  markOrderReady: (id: string, ready: boolean = true) =>
    request<{ success: boolean; orderId: string; isReady: boolean }>(`/orders/${id}/ready`, {
      method: 'POST',
      body: JSON.stringify({ ready }),
    }),

  markOrderCollected: (id: string) =>
    request<{ success: boolean; orderId: string; isReady: boolean; isCollected: boolean }>(
      `/orders/${id}/collect`,
      { method: 'POST' }
    ),

  dispatchOrder: (id: string) =>
    request<{ success: boolean; order: any }>(`/orders/${id}/dispatch`, {
      method: 'POST',
    }),

  addOrderItems: (id: string, items: any[]) =>
    request<{ order: any }>(`/orders/${id}/items`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  editOrderItems: (id: string, items: any[], reason?: string) =>
    request<{ order: any }>(`/orders/${id}/items`, {
      method: 'PUT',
      body: JSON.stringify({ items, reason }),
    }),

  collectPayment: (id: string, payload: any) =>
    request<{
      success: boolean;
      order: any;
      loyalty?: { loyaltyPoints: number; targetOrders: number; completed: boolean } | null;
      deductions?: Record<string, number>;
    }>(`/orders/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelOrder: (id: string, payload: { reason: string; adminPassword?: string }) =>
    request<{ success: boolean; order: any }>(`/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Website & Online Ordering
  getPublicConfig: () =>
    request<{
      isOpen: boolean;
      isPaused: boolean;
      flatDeliveryFee: number;
      couponsEnabled: boolean;
      taxRate: number;
      taxEnabled: boolean;
      cafePhone: string | null;
      buddyConfig?: {
        enabled: boolean;
        spotlightProductIds: string[];
        mostDemandingProductIds: string[];
        upsellThresholdRs: number;
      } | null;
    }>('/public/config'),

  toggleWebsitePause: (isPaused: boolean) =>
    request<{
      success: boolean;
      config: {
        id: string;
        isPaused: boolean;
        flatDeliveryFee: number;
        couponsEnabled: boolean;
        cafePhone: string | null;
      };
    }>('/admin/website/pause', {
      method: 'POST',
      body: JSON.stringify({ isPaused }),
    }),

  getActiveOrders: (sinceVersion?: number) =>
    request<{ orders?: any[]; unchanged?: boolean; version?: number }>(
      sinceVersion !== undefined ? `/orders/active?sinceVersion=${sinceVersion}` : '/orders/active'
    ),

  getShiftOrders: () => request<{ orders: any[] }>('/orders/shift'),

  getOrders: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    date?: string;
    orderType?: string;
    paymentMethod?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.date) qs.set('date', params.date);
    if (params?.orderType && params.orderType !== 'ALL') qs.set('orderType', params.orderType);
    if (params?.paymentMethod && params.paymentMethod !== 'ALL') qs.set('paymentMethod', params.paymentMethod);
    if (params?.sortBy) qs.set('sortBy', params.sortBy);
    if (params?.sortOrder) qs.set('sortOrder', params.sortOrder);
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

