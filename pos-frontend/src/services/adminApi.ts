import { getAuthToken, removeAuthToken } from './api';

const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:5000/api' : '/api';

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

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) {
      removeAuthToken();
      localStorage.removeItem('fb_user');
      window.dispatchEvent(new CustomEvent('fb_session_expired', { detail: data?.error }));
    }
    throw new Error(data?.error || `Admin request failed (HTTP ${res.status})`);
  }
  if (data === null) {
    throw new Error('Invalid non-JSON response from server');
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
  digitalSales?: number;
  totalSales: number;
  cashIn: number;
  cashOut: number;
  expectedCash: number | null;
  countedCash: number | null;
  variance: number | null;
  notes: string | null;
  movementsCount: number;
  movements?: Array<{
    id: string;
    type: 'CASH_IN' | 'CASH_OUT';
    amount: number;
    reason: string;
    userName: string;
    createdAt: string;
  }>;
  ordersCount: number;
}

export type AnalyticsPeriod = 'today' | 'week' | 'month' | 'year' | 'all';

export interface TopSellingItem {
  productName: string;
  variantName: string;
  quantitySold: number;
  revenue: number;
}

export interface SalesTrendPoint {
  label: string;
  revenue: number;
  ordersCount: number;
}

export interface ChannelSummaryItem {
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'ONLINE';
  ordersCount: number;
  revenue: number;
}

export interface PeakHourItem {
  hour: number;
  label: string;
  ordersCount: number;
  revenue: number;
}

export interface ItemSalesRow {
  variantId: string;
  productName: string;
  variantName: string;
  categoryName: string;
  price: number;
  quantitySold: number;
  revenue: number;
}

export interface AnalyticsSummary {
  period?: AnalyticsPeriod;
  totalRevenue: number;
  netSales?: number;
  taxCollected?: number;
  todayTaxCollected?: number;
  totalDiscounts?: number;
  totalCash: number;
  totalCard: number;
  totalDigital?: number;
  ordersCount?: number;
  todayOrdersCount: number;
  lowStockCount: number;
  negativeStockCount: number;
  activeCashiersCount: number;
  totalIngredientsCount: number;
  vendorPayable?: number;
  payableVendorsCount?: number;
  vendorPaid?: number;
  vendorPaymentsCount?: number;
  topItems?: TopSellingItem[];
  salesTrend?: SalesTrendPoint[];
  onlineOrdersCount?: number;
  buddyRevenue?: number;
  onlineDirectRevenue?: number;
  channelSummary?: ChannelSummaryItem[];
  peakHours?: PeakHourItem[];
  deadItemsCount?: number;
  itemSales?: ItemSalesRow[];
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

export type VendorPaymentMethodType = 'CASH_DRAWER' | 'BANK_TRANSFER' | 'DIGITAL_WALLET' | 'OWNER_CASH';
export type PurchaseStatusType = 'UNPAID' | 'PARTIAL' | 'PAID' | 'VOIDED';
export type VendorLedgerEntryType = 'OPENING' | 'PURCHASE' | 'PAYMENT' | 'RETURN' | 'VOID' | 'ADJUSTMENT';

export interface StockAdjustmentPayload {
  ingredientId: string;
  quantityChange: number;
  type: 'RESTOCK_PURCHASE' | 'WASTAGE_SPOILAGE' | 'MANUAL_AUDIT';
  supplierId?: string | null;
  unitCost?: number | null;
  reason?: string;
  recordPurchaseBill?: boolean;
  paidAmount?: number;
  paymentMethod?: VendorPaymentMethodType;
  unitLabel?: string;
  unitMultiplier?: number;
}

export interface VendorAccountSummary {
  totalPayable: number;
  payableVendorsCount: number;
  totalReceivable: number;
  receivableVendorsCount: number;
  netPosition: number;
  totalPurchased30d: number;
  totalPaid30d: number;
}

export interface VendorAccountItem {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  currentBalance: number;
  totalPurchased: number;
  totalPaid: number;
  lastTransactionAt?: string | null;
  isActive: boolean;
  createdAt: string;
  linkedItemsCount: number;
  unpaidBillsCount: number;
}

export interface PurchaseInvoiceItemRecord {
  id: string;
  ingredientId: string;
  ingredientName: string;
  baseUnit: string;
  quantity: number;
  unitLabel: string;
  unitMultiplier: number;
  baseQuantity: number;
  unitCostInput: number;
  costPerBaseUnit: number;
  lineTotal: number;
}

export interface PurchaseInvoiceRecord {
  id: string;
  invoiceNumber: string;
  vendorBillNo?: string | null;
  supplierId: string;
  supplierName: string;
  invoiceDate: string;
  subtotal: number;
  discountAmount: number;
  otherCharges: number;
  totalAmount: number;
  paidAmount: number;
  returnedAmount?: number;
  balanceDue: number;
  status: PurchaseStatusType;
  notes?: string | null;
  voidReason?: string | null;
  voidedAt?: string | null;
  createdByName?: string;
  createdAt: string;
  items: PurchaseInvoiceItemRecord[];
}

export interface VendorPaymentRecord {
  id: string;
  paymentNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseInvoiceId?: string | null;
  invoiceNumber?: string | null;
  paymentDate: string;
  amount: number;
  paymentMethod: VendorPaymentMethodType;
  referenceNo?: string | null;
  notes?: string | null;
  cashMovementId?: string | null;
  createdByName: string;
  createdAt: string;
}

export interface VendorLedgerEntryItem {
  id: string;
  entryDate: string;
  type: VendorLedgerEntryType;
  refNumber: string;
  narration: string;
  debit: number;
  credit: number;
  balanceAfter: number;
  paymentMethod?: VendorPaymentMethodType | null;
  purchaseInvoiceId?: string | null;
  vendorPaymentId?: string | null;
  vendorReturnId?: string | null;
  createdByName: string;
  createdAt: string;
}

export interface VendorLedgerResponse {
  vendor: {
    id: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    currentBalance: number;
    totalPurchased: number;
    totalPaid: number;
    isActive: boolean;
    linkedItems: Array<{
      id: string;
      name: string;
      sku: string;
      unit: string;
      currentStock: number;
      costPerUnit: number;
    }>;
    legacyStockLogs: Array<{
      id: string;
      type: string;
      ingredientName: string;
      unit: string;
      quantityDelta: number;
      unitCost: number | null;
      reason: string | null;
      userName: string;
      createdAt: string;
    }>;
  };
  period: {
    openingBalance: number;
    periodDebit: number;
    periodCredit: number;
    closingBalance: number;
  };
  entries: VendorLedgerEntryItem[];
  nextCursor: string | null;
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

export type BuddyTonePreset = 'FRIENDLY' | 'CONCISE' | 'PLAYFUL' | 'PREMIUM';

export interface BuddyRemoteConfigDTO {
  enabled: boolean;
  spotlightProductIds: string[];
  mostDemandingProductIds: string[];
  upsellThresholdRs: number;
  freeDeliveryThresholdRs?: number;
  highMarginProductIds?: string[];
  clearanceProductIds?: string[];
  clearanceBadgeText?: string;
  tonePreset?: BuddyTonePreset;
  maxNudgesPerSession?: number;
  excludedCategoryIds?: string[];
  excludedProductIds?: string[];
  mixAutoBestsellersInTrending?: boolean;
  moodProductIds?: {
    coffee?: string[];
    fizz?: string[];
    sweet?: string[];
    savory?: string[];
  };
  filterProductIds?: {
    under500?: string[];
    notTooSweet?: string[];
    caffeineFree?: string[];
  };
  timeSlotProductIds?: {
    morning?: string[];
    afternoon?: string[];
    evening?: string[];
    latenight?: string[];
  };
  groupDrinkProductIds?: string[];
  groupTreatProductIds?: string[];
  groupPlanCounts?: {
    solo?: { drinks?: number; treats?: number };
    duo?: { drinks?: number; treats?: number };
    squad?: { drinks?: number; treats?: number };
    party?: { drinks?: number; treats?: number };
  };
  upsellProductIds?: string[];
  ambientMessages?: string[];
  showAmbientProductImages?: boolean;
  ambientImageProductIds?: string[];
}

export interface BuddyRoiReportDTO {
  days: number;
  buddyRevenue: number;
  directRevenue: number;
  buddyItemsSold: number;
  directItemsSold: number;
  buddyOrdersCount: number;
  directOrdersCount: number;
  draftOrdersCount?: number;
  buddyOrderSharePct: number;
  buddyOrderAov: number;
  directOrderAov: number;
  aovLiftPct: number;
  topBuddyItems: Array<{
    productId: string;
    productName: string;
    quantitySold: number;
    revenue: number;
  }>;
}

export interface WebsiteConfig {
  id: string;
  isPaused: boolean;
  flatDeliveryFee: number;
  couponsEnabled: boolean;
  cafePhone: string | null;
  buddyConfig?: BuddyRemoteConfigDTO | null;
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

async function uploadImageRequest<T>(path: string, file: File): Promise<T> {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append('image', file);
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) {
      removeAuthToken();
      localStorage.removeItem('fb_user');
      window.dispatchEvent(new CustomEvent('fb_session_expired', { detail: data?.error }));
    }
    throw new Error(data?.error || `Failed to upload image (HTTP ${res.status})`);
  }
  if (data === null) {
    throw new Error('Invalid non-JSON response from server');
  }
  return data as T;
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

  deleteShift: (id: string, adminPassword: string) =>
    adminRequest<{ success: boolean; message: string }>(`/admin/shifts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ adminPassword }),
    }),

  getAnalyticsSummary: (period: AnalyticsPeriod = 'today') =>
    adminRequest<AnalyticsSummary>(`/admin/analytics/summary?period=${encodeURIComponent(period)}`),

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

  uploadProductImage: (productId: string, file: File): Promise<{ success: boolean; product: any }> =>
    uploadImageRequest<{ success: boolean; product: any }>(`/menu/products/${productId}/upload-image`, file),

  removeProductImage: (productId: string) =>
    adminRequest<{ success: boolean; product: any }>(`/menu/products/${productId}/image`, {
      method: 'DELETE',
    }),

  createCategory: (payload: { name: string; sortOrder?: number; isTaxable?: boolean }) =>
    adminRequest<{ success: boolean; category: any }>('/menu/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: string, payload: { name?: string; sortOrder?: number; isTaxable?: boolean; isActive?: boolean }) =>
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
    showOnWebsite?: boolean;
    variants: Array<{
      name: string;
      price: number;
      websitePrice?: number | null;
      costPrice?: number;
      isDefault?: boolean;
    }>;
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
      showOnWebsite?: boolean;
      isActive?: boolean;
      variants?: Array<{
        id?: string;
        name: string;
        price: number;
        websitePrice?: number | null;
        costPrice?: number;
        isDefault?: boolean;
      }>;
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

  // --- Unified Vendor Purchasing & Accounts Payable Ledger ---
  getVendorAccountsSummary: (includeInactive = false) =>
    adminRequest<{ summary: VendorAccountSummary; vendors: VendorAccountItem[] }>(
      `/admin/vendors/accounts${includeInactive ? '?includeInactive=true' : ''}`
    ),

  createSupplier: (payload: {
    name: string;
    phone?: string;
    email?: string;
    address?: string;
    openingBalance?: {
      balanceType: 'PAYABLE' | 'ADVANCE';
      amount: number;
      entryDate?: string;
      notes?: string;
      idempotencyKey?: string;
    };
  }) =>
    adminRequest<{ success: boolean; supplier: VendorAccountItem }>('/admin/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSupplier: (
    id: string,
    payload: { name?: string; phone?: string | null; email?: string | null; address?: string | null; isActive?: boolean }
  ) =>
    adminRequest<{ success: boolean; supplier: VendorAccountItem }>(`/admin/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  setVendorOpeningBalance: (
    vendorId: string,
    payload: {
      balanceType: 'PAYABLE' | 'ADVANCE';
      amount: number;
      entryDate?: string;
      notes?: string;
      idempotencyKey?: string;
    }
  ) =>
    adminRequest<{ success: boolean; entry: VendorLedgerEntryItem; supplierBalance: number }>(
      `/admin/vendors/${vendorId}/opening-balance`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getVendorLedger: (
    vendorId: string,
    params?: { from?: string; to?: string; type?: string; cursor?: string; limit?: number; includeItems?: '0' | '1' }
  ) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.type && params.type !== 'ALL') qs.set('type', params.type);
    if (params?.cursor) qs.set('cursor', params.cursor);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.includeItems) qs.set('includeItems', params.includeItems);
    const q = qs.toString();
    return adminRequest<VendorLedgerResponse>(`/admin/vendors/${vendorId}/ledger${q ? `?${q}` : ''}`);
  },

  downloadVendorLedgerCsv: async (
    vendorId: string,
    vendorName: string,
    params?: { from?: string; to?: string; type?: string }
  ) => {
    const qs = new URLSearchParams({ format: 'csv' });
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.type && params.type !== 'ALL') qs.set('type', params.type);
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/vendors/${vendorId}/ledger?${qs.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (res.status === 401) {
      removeAuthToken();
      localStorage.removeItem('fb_user');
      window.dispatchEvent(new CustomEvent('fb_session_expired', { detail: 'Session expired' }));
      throw new Error('Session expired');
    }
    if (!res.ok) throw new Error('Failed to export CSV');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger-${vendorName.replace(/[^a-z0-9]/gi, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  getNextPurchaseNumber: () =>
    adminRequest<{ nextInvoiceNumber: string }>('/admin/purchases/next-number'),

  createPurchaseInvoice: (payload: {
    supplierId: string;
    vendorBillNo?: string | null;
    invoiceDate?: string;
    discountAmount?: number;
    otherCharges?: number;
    paidAmount?: number;
    paymentMethod?: VendorPaymentMethodType;
    paymentReferenceNo?: string | null;
    notes?: string | null;
    idempotencyKey?: string;
    items: Array<{
      ingredientId: string;
      quantity: number;
      unitLabel: string;
      unitMultiplier: number;
      pricingMode: 'PER_UNIT' | 'LINE_TOTAL';
      priceInput: number;
    }>;
  }) =>
    adminRequest<{ success: boolean; invoice: PurchaseInvoiceRecord; payment?: any }>('/admin/purchases', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPurchaseInvoices: (params?: { supplierId?: string; status?: string; search?: string; cursor?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.supplierId) qs.set('supplierId', params.supplierId);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    if (params?.cursor) qs.set('cursor', params.cursor);
    if (params?.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return adminRequest<{ invoices: PurchaseInvoiceRecord[]; nextCursor: string | null }>(
      `/admin/purchases${q ? `?${q}` : ''}`
    );
  },

  voidPurchaseInvoice: (invoiceId: string, payload: { reason: string; adminPassword: string }) =>
    adminRequest<{ success: boolean; invoice: PurchaseInvoiceRecord }>(`/admin/purchases/${invoiceId}/void`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordVendorPayment: (
    vendorId: string,
    payload: {
      purchaseInvoiceId?: string | null;
      paymentDate?: string;
      amount: number;
      paymentMethod: VendorPaymentMethodType;
      referenceNo?: string | null;
      notes?: string | null;
      idempotencyKey?: string;
    }
  ) =>
    adminRequest<{
      success: boolean;
      payment: VendorPaymentRecord;
      allocations: Array<{ invoiceId: string; invoiceNumber: string; appliedAmount: number; nextStatus: PurchaseStatusType }>;
      unallocatedAdvance: number;
      supplierBalance: number;
    }>(`/admin/vendors/${vendorId}/payments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getVendorPayments: (params?: { supplierId?: string; paymentMethod?: string; search?: string; cursor?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.supplierId) qs.set('supplierId', params.supplierId);
    if (params?.paymentMethod && params.paymentMethod !== 'ALL') qs.set('paymentMethod', params.paymentMethod);
    if (params?.search) qs.set('search', params.search);
    if (params?.cursor) qs.set('cursor', params.cursor);
    if (params?.limit) qs.set('limit', String(params.limit));
    const q = qs.toString();
    return adminRequest<{ payments: VendorPaymentRecord[]; nextCursor: string | null }>(
      `/admin/vendors/payments${q ? `?${q}` : ''}`
    );
  },

  createPurchaseReturn: (
    vendorId: string,
    payload: {
      purchaseInvoiceId?: string | null;
      returnDate?: string;
      refundToCashDrawer: boolean;
      reason: string;
      idempotencyKey?: string;
      items: Array<{
        ingredientId: string;
        quantity: number;
        unitLabel: string;
        unitMultiplier: number;
        unitCost: number;
      }>;
    }
  ) =>
    adminRequest<{ success: boolean; vendorReturn: any; supplierBalance: number }>(
      `/admin/vendors/${vendorId}/returns`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateWebsiteConfig: (payload: {
    isPaused: boolean;
    flatDeliveryFee: number;
    couponsEnabled: boolean;
    cafePhone?: string | null;
    buddyConfig?: BuddyRemoteConfigDTO | null;
  }) =>
    adminRequest<{ success: boolean; config: WebsiteConfig }>('/admin/website/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getBuddyRoiReport: (days = 30) =>
    adminRequest<BuddyRoiReportDTO>(`/admin/website/buddy-report?days=${days}`),

  uploadWebsiteProductImage: (productId: string, file: File) =>
    uploadImageRequest<{ success: boolean; product: { id: string; websiteImageUrl: string | null } }>(
      `/admin/website/products/${productId}/image`,
      file
    ),

  removeWebsiteProductImage: (productId: string) =>
    adminRequest<{ success: boolean; product: { id: string; websiteImageUrl: string | null } }>(
      `/admin/website/products/${productId}/image`,
      { method: 'DELETE' }
    ),

  uploadCategoryBanner: (categoryId: string, file: File) =>
    uploadImageRequest<{ success: boolean; category: { id: string; bannerImageUrl: string | null } }>(
      `/admin/website/categories/${categoryId}/banner`,
      file
    ),

  removeCategoryBanner: (categoryId: string) =>
    adminRequest<{ success: boolean; category: { id: string; bannerImageUrl: string | null } }>(
      `/admin/website/categories/${categoryId}/banner`,
      { method: 'DELETE' }
    ),

  listCarouselSlides: () =>
    adminRequest<{ slides: any[] }>('/admin/website/carousels'),

  createCarouselSlide: (payload: {
    title: string;
    subtitle?: string | null;
    linkUrl?: string | null;
    sortOrder?: number;
    isActive?: boolean;
  }) =>
    adminRequest<{ success: boolean; slide: any }>('/admin/website/carousels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCarouselSlide: (
    id: string,
    payload: {
      title?: string;
      subtitle?: string | null;
      linkUrl?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    }
  ) =>
    adminRequest<{ success: boolean; slide: any }>(`/admin/website/carousels/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCarouselSlide: (id: string) =>
    adminRequest<{ success: boolean }>(`/admin/website/carousels/${id}`, {
      method: 'DELETE',
    }),

  uploadCarouselSlideImage: (id: string, file: File) =>
    uploadImageRequest<{ success: boolean; slide: any }>(`/admin/website/carousels/${id}/image`, file),
};

