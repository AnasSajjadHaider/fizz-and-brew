import { z } from 'zod';
import {
  UserRole,
  OrderStatus,
  OrderType,
  PaymentMethod,
  CashMovementType,
  DiscountType,
  IngredientType,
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
  openingFloat: z.number().finite('Opening float must be a valid number').nonnegative('Opening float must be non-negative'),
  notes: z.string().trim().max(250, 'Notes too long').optional(),
});
export type OpenShiftInput = z.infer<typeof OpenShiftSchema>;

export const CashMovementSchema = z.object({
  type: z.nativeEnum(CashMovementType),
  amount: z.number().finite('Amount must be a valid number').positive('Amount must be greater than zero'),
  reason: z.string().trim().min(1, 'Reason is required').max(120, 'Reason too long'),
});
export type CashMovementInput = z.infer<typeof CashMovementSchema>;

export const CloseShiftSchema = z.object({
  countedCash: z.number().finite('Counted cash must be a valid number').nonnegative('Counted cash must be non-negative'),
  notes: z.string().trim().max(250, 'Notes too long').optional(),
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
  promotionId: z.string().optional(),
  manualDiscountType: z.nativeEnum(DiscountType).optional(),
  manualDiscountValue: z.number().nonnegative().optional(),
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

export const CreatePromotionSchema = z.object({
  name: z.string().min(1, 'Name is required').max(60, 'Name too long'),
  code: z.string().trim().max(30).optional().nullable(),
  type: z.nativeEnum(DiscountType).default(DiscountType.PERCENTAGE),
  value: z.number().positive('Discount value must be greater than zero'),
  minOrderAmount: z.number().nonnegative().optional().default(0),
  isActive: z.boolean().optional().default(true),
});
export type CreatePromotionInput = z.infer<typeof CreatePromotionSchema>;

export const UpdatePromotionSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  code: z.string().trim().max(30).optional().nullable(),
  type: z.nativeEnum(DiscountType).optional(),
  value: z.number().positive().optional(),
  minOrderAmount: z.number().nonnegative().optional(),
  isActive: z.boolean().optional(),
});
export type UpdatePromotionInput = z.infer<typeof UpdatePromotionSchema>;

export const UpdateLoyaltyConfigSchema = z.object({
  targetOrders: z.number().int().min(1, 'Minimum 1 order').max(100, 'Maximum 100 orders'),
  prizeName: z.string().trim().min(1, 'Prize name is required').max(80, 'Prize name too long'),
  isEnabled: z.boolean().optional(),
});
export type UpdateLoyaltyConfigInput = z.infer<typeof UpdateLoyaltyConfigSchema>;

export const UpdateTaxConfigSchema = z.object({
  isEnabled: z.boolean(),
  cashRate: z.number().min(0, 'Min 0%').max(50, 'Max 50%'),
  cardRate: z.number().min(0, 'Min 0%').max(50, 'Max 50%'),
  taxLabel: z.string().trim().min(1).max(30).optional(),
});
export type UpdateTaxConfigInput = z.infer<typeof UpdateTaxConfigSchema>;

export const CreateIngredientSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name too long'),
  sku: z.string().trim().min(1, 'SKU is required').max(40, 'SKU too long'),
  type: z.nativeEnum(IngredientType).default(IngredientType.RAW_MATERIAL),
  baseUnitId: z.string().min(1, 'Unit is required'),
  supplierId: z.string().min(1).optional().nullable(),
  currentStock: z.number().finite().nonnegative('Initial stock cannot be negative').default(0),
  lowStockThreshold: z.number().finite().nonnegative('Threshold cannot be negative').default(0),
  costPerBaseUnit: z.number().finite().nonnegative('Cost cannot be negative').default(0),
});
export type CreateIngredientInput = z.infer<typeof CreateIngredientSchema>;

export const CreateSupplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required').max(100, 'Name too long'),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().max(80).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
});
export type CreateSupplierInput = z.infer<typeof CreateSupplierSchema>;

export const AdjustInventorySchema = z.object({
  ingredientId: z.string().min(1, 'Ingredient is required'),
  quantityChange: z.number().finite('Quantity must be a valid number').refine((v) => v !== 0, 'Quantity change must be non-zero'),
  type: z.enum(['RESTOCK_PURCHASE', 'WASTAGE_SPOILAGE', 'MANUAL_AUDIT']),
  supplierId: z.string().min(1).optional().nullable(),
  unitCost: z.number().finite().nonnegative('Unit cost cannot be negative').optional().nullable(),
  reason: z.string().trim().max(200).optional(),
});
export type AdjustInventoryInput = z.infer<typeof AdjustInventorySchema>;

export const RecipeItemInputSchema = z.object({
  ingredientId: z.string().min(1, 'Ingredient is required'),
  quantityRequired: z.number().finite().positive('Quantity must be greater than zero'),
});

export const UpsertRecipeSchema = z.object({
  items: z.array(RecipeItemInputSchema),
});
export type UpsertRecipeInput = z.infer<typeof UpsertRecipeSchema>;


