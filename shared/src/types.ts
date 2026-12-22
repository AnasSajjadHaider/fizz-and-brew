import {
  UserRole,
  OrderStatus,
  OrderType,
  PaymentMethod,
  CashMovementType,
  ShiftStatus,
  VarianceStatus,
  DiscountType,
} from './enums.js';

export interface UserDTO {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  isActive: boolean;
}

export interface UnitDTO {
  id: string;
  name: string;
  symbol: string;
  baseUnitId?: string | null;
  conversionFactor: number;
}

export interface IngredientDTO {
  id: string;
  name: string;
  sku: string;
  baseUnitId: string;
  currentStock: number;
  lowStockThreshold: number;
  costPerBaseUnit: number;
  isActive: boolean;
}

export interface ModifierDTO {
  id: string;
  name: string;
  extraPrice: number;
  ingredientId?: string | null;
  ingredientQuantity?: number | null;
}

export interface ProductVariantDTO {
  id: string;
  productId: string;
  name: string;
  price: number;
  costPrice: number;
  isDefault: boolean;
  isAvailable: boolean;
  isActive: boolean;
}

export interface ProductDTO {
  id: string;
  categoryId: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  websiteImageUrl?: string | null;
  isKitchenItem: boolean;
  isAvailable: boolean;
  isActive: boolean;
  variants: ProductVariantDTO[];
}

export interface CategoryDTO {
  id: string;
  name: string;
  sortOrder: number;
  isTaxable?: boolean;
  bannerImageUrl?: string | null;
  isActive: boolean;
  products?: ProductDTO[];
}

export interface WebsiteCarouselSlideDTO {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface ShiftSummaryDTO {
  shiftId: string;
  cashierName: string;
  startTime: string;
  endTime?: string | null;
  openingFloat: number;
  cashSales: number;
  cardSales: number;
  digitalSales: number;
  cashIn: number;
  cashOut: number;
  expectedCash: number;
  countedCash?: number | null;
  variance?: number | null;
  varianceStatus?: VarianceStatus | null;
  status: ShiftStatus;
}

export interface OrderItemDTO {
  id: string;
  productVariantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  modifiers: {
    id: string;
    name: string;
    extraPrice: number;
  }[];
  notes?: string | null;
}

export interface OrderDTO {
  id: string;
  invoiceNumber: string;
  dailyTokenNumber: number;
  orderType: OrderType;
  tableNumber?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  discountType?: DiscountType | null;
  discountValue?: number | null;
  taxableSubtotal?: number;
  deliveryFee?: number;
  taxRate?: number;
  taxAmount?: number;
  grandTotal: number;
  paymentMethod?: PaymentMethod | null;
  amountPaidCash: number;
  amountPaidCard: number;
  amountPaidDigital: number;
  changeDue?: number | null;
  createdByName: string;
  items: OrderItemDTO[];
  createdAt: string;
  paidAt?: string | null;
}

export interface PrintOrderItem {
  name: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isTaxable?: boolean;
  modifiers?: string[];
  notes?: string;
  isEdited?: boolean;
}

export interface PrintOrderData {
  invoiceNumber: string;
  dailyTokenNumber: number;
  orderType: string;
  tableNumber?: string | null;
  cashierName?: string;
  waiterName?: string;
  customerName?: string;
  customerPhone?: string;
  items: PrintOrderItem[];
  subtotal: number;
  discountAmount: number;
  discountType?: DiscountType | null;
  discountValue?: number | null;
  taxableSubtotal?: number;
  deliveryFee?: number;
  taxRate?: number;
  taxAmount?: number;
  grandTotal: number;
  paymentMethod?: string | null;
  amountPaidCash?: number | null;
  amountPaidCard?: number | null;
  amountPaidDigital?: number | null;
  cashTendered?: number | null;
  changeDue?: number | null;
  loyaltyPoints?: number;
  loyaltyTarget?: number;
  loyaltyRewardCompleted?: boolean;
  isEdited?: boolean;
  isUnpaid?: boolean;
  cashTaxRate?: number;
  cashTaxAmount?: number;
  cashTotal?: number;
  cardTaxRate?: number;
  cardTaxAmount?: number;
  cardTotal?: number;
  createdAt?: string;
}

export interface PromotionDTO {
  id: string;
  name: string;
  code?: string | null;
  type: DiscountType;
  value: number;
  minOrderAmount: number;
  isActive: boolean;
  createdAt: string;
}

export interface LoyaltyConfigDTO {
  id: string;
  targetOrders: number;
  prizeName: string;
  isEnabled: boolean;
}

export interface CustomerLoyaltyDTO {
  id: string;
  name: string | null;
  phone: string | null;
  totalVisits: number;
  loyaltyPoints: number;
  rewardsRedeemed: number;
  invoiceNumbers: string[];
}

export interface TaxConfigDTO {
  id: string;
  isEnabled: boolean;
  cashRate: number;
  cardRate: number;
  taxLabel: string;
}


