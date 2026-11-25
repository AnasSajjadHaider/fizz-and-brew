import { getAuthToken, removeAuthToken } from './api';

const API_BASE = '/api';

async function adminRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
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
    if (res.status === 401) {
      removeAuthToken();
      localStorage.removeItem('fb_user');
      window.dispatchEvent(new CustomEvent('fb_session_expired', { detail: data.error }));
    }
    throw new Error(data.error || 'Admin request failed');
  }

  return data;
}

export interface StaffUser {
  id: string;
  name: string;
  username: string;
  role: 'SUPER_ADMIN' | 'COUNTER' | 'WAITER' | 'BARISTA';
  isActive: boolean;
  createdAt: string;
}

export interface ShiftHistoryItem {
  id: string;
  cashierName: string;
  cashierUsername: string;
  startTime: string;
  endTime: string | null;
  status: 'OPEN' | 'CLOSED';
  openingFloat: number;
  cashSales: number;
  cardSales: number;
  totalSales: number;
  cashIn: number;
  cashOut: number;
  expectedCash: number | null;
  countedCash: number | null;
  variance: number | null;
  notes: string | null;
  movementsCount: number;
  ordersCount: number;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  todayTaxCollected?: number;
  totalCash: number;
  totalCard: number;
  todayOrdersCount: number;
  lowStockCount: number;
  negativeStockCount: number;
  activeCashiersCount: number;
  totalIngredientsCount: number;
  activeShift?: {
    id: string;
    cashierName: string;
    cashierUsername: string;
    startTime: string;
    openingFloat: number;
    totalSales: number;
    ordersCount: number;
  } | null;
}

export interface StockAdjustmentPayload {
  ingredientId: string;
  quantityChange: number;
  type: 'RESTOCK_PURCHASE' | 'WASTAGE_SPOILAGE' | 'MANUAL_AUDIT';
  supplierId?: string | null;
  unitCost?: number | null;
  reason?: string;
}

export interface PromotionItem {
  id: string;
  name: string;
  code?: string | null;
  type: 'PERCENTAGE' | 'FIXED_AMOUNT';
  value: number;
  minOrderAmount: number;
  isActive: boolean;
  createdAt: string;
}

export interface LoyaltyConfigItem {
  id: string;
  targetOrders: number;
  prizeName: string;
  isEnabled: boolean;
}

export interface CustomerLoyaltyItem {
  id: string;
  name: string | null;
  phone: string | null;
  totalVisits: number;
  loyaltyPoints: number;
  rewardsRedeemed: number;
  totalSpent?: number;
  createdAt?: string;
  lastOrderAt?: string | null;
  invoiceNumbers: string[];
}

export const adminApi = {
  getStaffUsers: () => adminRequest<{ users: StaffUser[] }>('/users'),

  createStaffUser: (payload: { name: string; username: string; password: string; role: string }) =>
    adminRequest<{ user: StaffUser }>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStaffUser: (
    userId: string,
    payload: { name: string; username: string; role: string; password?: string }
  ) =>
    adminRequest<{ success: boolean; user: StaffUser }>(`/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  toggleUserStatus: (userId: string, isActive: boolean) =>
    adminRequest<{ success: boolean; user: StaffUser }>(`/admin/users/${userId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ isActive }),
    }),

  getShiftHistory: () => adminRequest<{ shifts: ShiftHistoryItem[] }>('/admin/shifts/history'),

  getAnalyticsSummary: () => adminRequest<AnalyticsSummary>('/admin/analytics/summary'),

  adjustStock: (payload: StockAdjustmentPayload) =>
    adminRequest<{ success: boolean; ingredient: any }>('/admin/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleProductAvailability: (payload: { targetType: 'PRODUCT' | 'VARIANT'; targetId: string; isAvailable: boolean }) =>
    adminRequest<{ success: boolean }>('/menu/availability', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadProductImage: async (productId: string, file: File): Promise<{ success: boolean; product: any }> => {
    const token = getAuthToken();
    const formData = new FormData();
    formData.append('image', file);
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE}/menu/products/${productId}/upload-image`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) {
        removeAuthToken();
        localStorage.removeItem('fb_user');
        window.dispatchEvent(new CustomEvent('fb_session_expired', { detail: data.error }));
      }
      throw new Error(data.error || 'Failed to upload product image');
    }
    return data;
  },

  removeProductImage: (productId: string) =>
    adminRequest<{ success: boolean; product: any }>(`/menu/products/${productId}/image`, {
      method: 'DELETE',
    }),

  createCategory: (payload: { name: string; sortOrder?: number }) =>
    adminRequest<{ success: boolean; category: any }>('/menu/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: string, payload: { name?: string; sortOrder?: number; isActive?: boolean }) =>
    adminRequest<{ success: boolean; category: any }>(`/menu/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: string) =>
    adminRequest<{ success: boolean; message: string }>(`/menu/categories/${id}`, {
      method: 'DELETE',
    }),

  createProduct: (payload: {
    categoryId: string;
    name: string;
    description?: string;
    isKitchenItem?: boolean;
    isAvailable?: boolean;
    variants: Array<{ name: string; price: number; costPrice?: number; isDefault?: boolean }>;
  }) =>
    adminRequest<{ success: boolean; product: any }>('/menu/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProduct: (
    id: string,
    payload: {
      categoryId?: string;
      name?: string;
      description?: string | null;
      isKitchenItem?: boolean;
      isAvailable?: boolean;
      isActive?: boolean;
      variants?: Array<{ id?: string; name: string; price: number; costPrice?: number; isDefault?: boolean }>;
    }
  ) =>
    adminRequest<{ success: boolean; product: any }>(`/menu/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteProduct: (id: string) =>
    adminRequest<{ success: boolean; message: string }>(`/menu/products/${id}`, {
      method: 'DELETE',
    }),

  getTables: () =>
    adminRequest<{ success: boolean; tables: any[] }>('/tables'),

  createTable: (payload: { name: string; label?: string; capacity?: number; sortOrder?: number }) =>
    adminRequest<{ success: boolean; table: any }>('/tables', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTable: (id: string, payload: { name?: string; label?: string; capacity?: number; sortOrder?: number; isActive?: boolean }) =>
    adminRequest<{ success: boolean; table: any }>(`/tables/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTable: (id: string) =>
    adminRequest<{ success: boolean; message: string }>(`/tables/${id}`, {
      method: 'DELETE',
    }),

  getPromotions: () =>
    adminRequest<{ promotions: PromotionItem[] }>('/promotions'),

  createPromotion: (payload: {
    name: string;
    code?: string | null;
    type: 'PERCENTAGE' | 'FIXED_AMOUNT';
    value: number;
    minOrderAmount?: number;
    isActive?: boolean;
  }) =>
    adminRequest<{ promotion: PromotionItem }>('/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePromotion: (
    id: string,
    payload: {
      name?: string;
      code?: string | null;
      type?: 'PERCENTAGE' | 'FIXED_AMOUNT';
      value?: number;
      minOrderAmount?: number;
      isActive?: boolean;
    }
  ) =>
    adminRequest<{ promotion: PromotionItem }>(`/promotions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deletePromotion: (id: string) =>
    adminRequest<{ success: boolean }>(`/promotions/${id}`, {
      method: 'DELETE',
    }),

  getLoyaltyConfig: () =>
    adminRequest<{ config: LoyaltyConfigItem }>('/loyalty/config'),

  updateLoyaltyConfig: (payload: { targetOrders: number; prizeName: string; isEnabled?: boolean }) =>
    adminRequest<{ config: LoyaltyConfigItem }>('/loyalty/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getCustomers: (search?: string) => {
    const qs = search && search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return adminRequest<{
      totalCustomers: number;
      targetOrders: number;
      prizeName: string;
      customers: CustomerLoyaltyItem[];
    }>(`/customers${qs}`);
  },

  getTaxConfig: () =>
    adminRequest<{
      config: { id: string; isEnabled: boolean; cashRate: number; cardRate: number; taxLabel: string };
    }>('/tax/config'),

  updateTaxConfig: (payload: { isEnabled: boolean; cashRate: number; cardRate: number; taxLabel?: string }) =>
    adminRequest<{
      config: { id: string; isEnabled: boolean; cashRate: number; cardRate: number; taxLabel: string };
    }>('/tax/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

