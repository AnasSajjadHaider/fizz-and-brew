import { z } from 'zod';
import {
  UserRole,
  OrderStatus,
  OrderType,
  PaymentMethod,
  CashMovementType,
  DiscountType,
} from './enums.js';

export const LoginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const VerifyAdminPasswordSchema = z.object({
  adminPassword: z.string().min(1, 'Admin password is required'),
});
export type VerifyAdminPasswordInput = z.infer<typeof VerifyAdminPasswordSchema>;

export const OpenShiftSchema = z.object({
  openingFloat: z.number().nonnegative('Opening float must be non-negative'),
  notes: z.string().optional(),
});
export type OpenShiftInput = z.infer<typeof OpenShiftSchema>;

export const CashMovementSchema = z.object({
  type: z.nativeEnum(CashMovementType),
  amount: z.number().positive('Amount must be greater than zero'),
  reason: z.string().min(1, 'Reason is required'),
});
export type CashMovementInput = z.infer<typeof CashMovementSchema>;

export const CloseShiftSchema = z.object({
  countedCash: z.number().nonnegative('Counted cash must be non-negative'),
  notes: z.string().optional(),
});
export type CloseShiftInput = z.infer<typeof CloseShiftSchema>;

export const OrderItemInputSchema = z.object({
  productVariantId: z.string().min(1, 'Variant ID is required'),
  quantity: z.number().int().positive('Quantity must be at least 1'),
  modifierIds: z.array(z.string()).default([]),
  notes: z.string().optional(),
});
export type OrderItemInput = z.infer<typeof OrderItemInputSchema>;

export const CreateOrderSchema = z.object({
  orderType: z.nativeEnum(OrderType),
  tableNumber: z.string().optional(),
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
  items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least 1 item'),
});
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export const CollectPaymentSchema = z.object({
  paymentMethod: z.nativeEnum(PaymentMethod),
  amountPaidCash: z.number().nonnegative().default(0),
  amountPaidCard: z.number().nonnegative().default(0),
  amountPaidDigital: z.number().nonnegative().default(0),
  cashTendered: z.number().nonnegative().optional(),
});
export type CollectPaymentInput = z.infer<typeof CollectPaymentSchema>;

export const CancelOrderSchema = z.object({
  reason: z.string().min(1, 'Cancellation reason is required'),
  adminPassword: z.string().min(1, 'Admin password required for cancellation'),
});
export type CancelOrderInput = z.infer<typeof CancelOrderSchema>;

export const ToggleAvailabilitySchema = z.object({
  targetType: z.enum(['PRODUCT', 'VARIANT']),
  targetId: z.string().min(1),
  isAvailable: z.boolean(),
});
export type ToggleAvailabilityInput = z.infer<typeof ToggleAvailabilitySchema>;

export const CreateCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(50, 'Category name too long'),
  sortOrder: z.number().int().nonnegative().optional(),
});
export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(50, 'Category name too long').optional(),
  sortOrder: z.number().int().nonnegative().optional(),
  isActive: z.boolean().optional(),
});
export type UpdateCategoryInput = z.infer<typeof UpdateCategorySchema>;

export const VariantInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Variant name is required'),
  price: z.number().positive('Price must be greater than zero'),
  costPrice: z.number().nonnegative('Cost price must be non-negative').optional().default(0),
  isDefault: z.boolean().optional().default(false),
  isAvailable: z.boolean().optional().default(true),
});
export type VariantInput = z.infer<typeof VariantInputSchema>;

export const CreateProductSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  name: z.string().min(1, 'Product name is required').max(100, 'Product name too long'),
  description: z.string().optional(),
  isKitchenItem: z.boolean().optional().default(true),
  isAvailable: z.boolean().optional().default(true),
  variants: z.array(VariantInputSchema).min(1, 'At least one variant/price is required'),
});
export type CreateProductInput = z.infer<typeof CreateProductSchema>;

export const UpdateProductSchema = z.object({
  categoryId: z.string().min(1).optional(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional().nullable(),
  isKitchenItem: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  isActive: z.boolean().optional(),
  variants: z.array(VariantInputSchema).optional(),
});
export type UpdateProductInput = z.infer<typeof UpdateProductSchema>;


