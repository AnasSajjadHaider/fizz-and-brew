export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  COUNTER: 'COUNTER',
  WAITER: 'WAITER',
  BARISTA: 'BARISTA',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const OrderStatus = {
  DRAFT: 'DRAFT',
  PUNCHED: 'PUNCHED',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const OrderType = {
  DINE_IN: 'DINE_IN',
  TAKEAWAY: 'TAKEAWAY',
  ONLINE: 'ONLINE',
} as const;

export type OrderType = (typeof OrderType)[keyof typeof OrderType];

export const PaymentMethod = {
  CASH: 'CASH',
  CARD: 'CARD',
  DIGITAL: 'DIGITAL',
  SPLIT: 'SPLIT',
} as const;

export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const CashMovementType = {
  CASH_IN: 'CASH_IN',
  CASH_OUT: 'CASH_OUT',
} as const;

export type CashMovementType = (typeof CashMovementType)[keyof typeof CashMovementType];

export const ShiftStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const;

export type ShiftStatus = (typeof ShiftStatus)[keyof typeof ShiftStatus];

export const VarianceStatus = {
  BALANCED: 'BALANCED',
  OVER: 'OVER',
  SHORT: 'SHORT',
} as const;

export type VarianceStatus = (typeof VarianceStatus)[keyof typeof VarianceStatus];

export const DiscountType = {
  PERCENTAGE: 'PERCENTAGE',
  FIXED_AMOUNT: 'FIXED_AMOUNT',
} as const;

export type DiscountType = (typeof DiscountType)[keyof typeof DiscountType];

