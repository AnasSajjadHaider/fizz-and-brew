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
  type: 'PURCHASE_INTAKE' | 'WASTAGE_SPOILAGE' | 'CORRECTION';
  reason?: string;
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
};

