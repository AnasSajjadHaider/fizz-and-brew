import { z } from 'zod';
import {
  UserRole,
  OrderStatus,
  OrderType,
  PaymentMethod,
  CashMovementType,
  DiscountType,
  IngredientType,
  VendorPaymentMethod,
  SupplierBalanceType,
  OnlineFulfillmentType,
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
  force: z.boolean().optional(),
});
export type CloseShiftInput = z.infer<typeof CloseShiftSchema>;

export const OrderItemInputSchema = z.object({
  productVariantId: z.string().min(1, 'Variant ID is required'),
  quantity: z
    .number()
    .int()
    .finite('Quantity must be a valid number')
    .positive('Quantity must be at least 1')
    .max(100, 'Quantity cannot exceed 100'),
  modifierIds: z
    .array(z.string().min(1, 'Modifier ID cannot be empty'))
    .max(20, 'Too many modifiers')
    .default([]),
  notes: z.string().trim().max(300, 'Notes too long').optional(),
  addedViaBuddy: z.boolean().optional(),
});
export type OrderItemInput = z.infer<typeof OrderItemInputSchema>;

export const CollectPaymentSchema = z
  .object({
    paymentMethod: z.nativeEnum(PaymentMethod),
    amountPaidCash: z.number().finite('Cash amount must be valid').nonnegative().default(0),
    amountPaidCard: z.number().finite('Card amount must be valid').nonnegative().default(0),
    amountPaidDigital: z.number().finite('Digital amount must be valid').nonnegative().default(0),
    cashTendered: z.number().finite('Cash tendered must be valid').nonnegative().optional(),
  })
  .refine(
    (data) => data.amountPaidCash + data.amountPaidCard + data.amountPaidDigital > 0,
    {
      message: 'Total paid amount must be greater than zero',
      path: ['amountPaidCash'],
    }
  );
export type CollectPaymentInput = z.infer<typeof CollectPaymentSchema>;

export const CreateOrderSchema = z
  .object({
    orderType: z.nativeEnum(OrderType),
    tableNumber: z.string().optional(),
    customerName: z.string().optional(),
    customerPhone: z.string().optional(),
    promotionId: z.string().optional(),
    manualDiscountType: z.nativeEnum(DiscountType).optional(),
    manualDiscountValue: z.number().finite('Discount value must be valid').nonnegative().optional(),
    adminPassword: z.string().optional(),
    items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least 1 item'),
    payment: CollectPaymentSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const hasType = data.manualDiscountType !== undefined;
    const hasValue = data.manualDiscountValue !== undefined;
    if (hasType !== hasValue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Both manualDiscountType and manualDiscountValue must be provided together',
        path: [hasType ? 'manualDiscountValue' : 'manualDiscountType'],
      });
    }
    if (
      data.manualDiscountType === DiscountType.PERCENTAGE &&
      data.manualDiscountValue !== undefined &&
      data.manualDiscountValue > 100
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Percentage discount cannot exceed 100%',
        path: ['manualDiscountValue'],
      });
    }
  });
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export const AddOrderItemsSchema = z.object({
  items: z.array(OrderItemInputSchema).min(1, 'At least 1 item is required'),
});
export type AddOrderItemsInput = z.infer<typeof AddOrderItemsSchema>;

export const EditOrderItemInputSchema = OrderItemInputSchema.extend({
  id: z.string().min(1).optional(),
});
export type EditOrderItemInput = z.infer<typeof EditOrderItemInputSchema>;

export const EditOrderItemsSchema = z.object({
  items: z.array(EditOrderItemInputSchema).min(1, 'Order must contain at least 1 item'),
  reason: z.string().trim().max(250, 'Reason too long').optional(),
});
export type EditOrderItemsInput = z.infer<typeof EditOrderItemsSchema>;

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
  isTaxable: z.boolean().optional(),
});
export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(50, 'Category name too long').optional(),
  sortOrder: z.number().int().nonnegative().optional(),
  isTaxable: z.boolean().optional(),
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

export const CreatePromotionSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(60, 'Name too long'),
    code: z.string().trim().max(30).optional().nullable(),
    type: z.nativeEnum(DiscountType).default(DiscountType.PERCENTAGE),
    value: z.number().finite('Discount value must be valid').positive('Discount value must be greater than zero'),
    minOrderAmount: z.number().finite('Minimum order amount must be valid').nonnegative().optional().default(0),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.type === DiscountType.PERCENTAGE && data.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Percentage discount cannot exceed 100%',
        path: ['value'],
      });
    }
  });
export type CreatePromotionInput = z.infer<typeof CreatePromotionSchema>;

export const UpdatePromotionSchema = z
  .object({
    name: z.string().min(1).max(60).optional(),
    code: z.string().trim().max(30).optional().nullable(),
    type: z.nativeEnum(DiscountType).optional(),
    value: z.number().finite('Discount value must be valid').positive().optional(),
    minOrderAmount: z.number().finite('Minimum order amount must be valid').nonnegative().optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === DiscountType.PERCENTAGE && data.value !== undefined && data.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Percentage discount cannot exceed 100%',
        path: ['value'],
      });
    }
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
  openingBalance: z
    .object({
      balanceType: z.nativeEnum(SupplierBalanceType),
      amount: z.number().finite('Amount must be valid').positive('Opening balance must be greater than zero'),
      entryDate: z.string().datetime().optional(),
      notes: z.string().trim().max(200).optional(),
      idempotencyKey: z.string().trim().max(80).optional(),
    })
    .optional(),
});
export type CreateSupplierInput = z.infer<typeof CreateSupplierSchema>;

export const AdjustInventorySchema = z.object({
  ingredientId: z.string().min(1, 'Ingredient is required'),
  quantityChange: z.number().finite('Quantity must be a valid number').refine((v) => v !== 0, 'Quantity change must be non-zero'),
  type: z.enum(['RESTOCK_PURCHASE', 'WASTAGE_SPOILAGE', 'MANUAL_AUDIT']),
  supplierId: z.string().min(1).optional().nullable(),
  unitCost: z.number().finite().nonnegative('Unit cost cannot be negative').optional().nullable(),
  reason: z.string().trim().max(200).optional(),
  recordPurchaseBill: z.boolean().optional(),
  paidAmount: z.number().finite().nonnegative().optional(),
  paymentMethod: z.nativeEnum(VendorPaymentMethod).optional(),
  unitLabel: z.string().trim().max(40).optional(),
  unitMultiplier: z.number().finite().positive().optional(),
});
export type AdjustInventoryInput = z.infer<typeof AdjustInventorySchema>;

export const UpdateSupplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required').max(100, 'Name too long').optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().max(80).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  isActive: z.boolean().optional(),
});
export type UpdateSupplierInput = z.infer<typeof UpdateSupplierSchema>;

export const VendorOpeningBalanceSchema = z.object({
  balanceType: z.nativeEnum(SupplierBalanceType),
  amount: z.number().finite('Amount must be valid').positive('Opening balance must be greater than zero'),
  entryDate: z.string().datetime().optional(),
  notes: z.string().trim().max(200).optional(),
  idempotencyKey: z.string().trim().max(80).optional(),
});
export type VendorOpeningBalanceInput = z.infer<typeof VendorOpeningBalanceSchema>;

export const PurchaseInvoiceLineInputSchema = z.object({
  ingredientId: z.string().min(1, 'Ingredient is required'),
  quantity: z.number().finite('Quantity must be valid').positive('Quantity must be greater than zero'),
  unitLabel: z.string().trim().min(1, 'Unit is required').max(40),
  unitMultiplier: z.number().finite('Multiplier must be valid').positive('Multiplier must be positive').default(1),
  pricingMode: z.enum(['PER_UNIT', 'LINE_TOTAL']).default('PER_UNIT'),
  priceInput: z.number().finite('Price must be valid').nonnegative('Price cannot be negative'),
});
export type PurchaseInvoiceLineInput = z.infer<typeof PurchaseInvoiceLineInputSchema>;

export const CreatePurchaseInvoiceSchema = z
  .object({
    supplierId: z.string().min(1, 'Vendor is required'),
    vendorBillNo: z.string().trim().max(60).optional().nullable(),
    invoiceDate: z.string().datetime().optional(),
    discountAmount: z.number().finite().nonnegative().default(0),
    otherCharges: z.number().finite().nonnegative().default(0),
    paidAmount: z.number().finite().nonnegative().default(0),
    paymentMethod: z.nativeEnum(VendorPaymentMethod).optional(),
    paymentReferenceNo: z.string().trim().max(80).optional().nullable(),
    notes: z.string().trim().max(250).optional().nullable(),
    idempotencyKey: z.string().trim().max(80).optional(),
    items: z.array(PurchaseInvoiceLineInputSchema).min(1, 'Purchase must contain at least 1 item'),
  })
  .refine((data) => (data.paidAmount || 0) <= 0 || Boolean(data.paymentMethod), {
    message: 'Payment method is required when paid amount is greater than zero',
    path: ['paymentMethod'],
  });
export type CreatePurchaseInvoiceInput = z.infer<typeof CreatePurchaseInvoiceSchema>;

export const VoidPurchaseInvoiceSchema = z.object({
  reason: z.string().trim().min(1, 'Void reason is required').max(200),
  adminPassword: z.string().min(1, 'Admin password is required'),
});
export type VoidPurchaseInvoiceInput = z.infer<typeof VoidPurchaseInvoiceSchema>;

export const CreateVendorPaymentSchema = z.object({
  purchaseInvoiceId: z.string().min(1).optional().nullable(),
  paymentDate: z.string().datetime().optional(),
  amount: z.number().finite('Amount must be valid').positive('Payment amount must be greater than zero'),
  paymentMethod: z.nativeEnum(VendorPaymentMethod),
  referenceNo: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(200).optional().nullable(),
  idempotencyKey: z.string().trim().max(80).optional(),
});
export type CreateVendorPaymentInput = z.infer<typeof CreateVendorPaymentSchema>;

export const PurchaseReturnLineInputSchema = z.object({
  ingredientId: z.string().min(1, 'Ingredient is required'),
  quantity: z.number().finite().positive('Return quantity must be positive'),
  unitLabel: z.string().trim().min(1).max(40),
  unitMultiplier: z.number().finite().positive().default(1),
  unitCost: z.number().finite().nonnegative('Return cost cannot be negative'),
});
export type PurchaseReturnLineInput = z.infer<typeof PurchaseReturnLineInputSchema>;

export const CreatePurchaseReturnSchema = z.object({
  purchaseInvoiceId: z.string().min(1).optional().nullable(),
  returnDate: z.string().datetime().optional(),
  refundToCashDrawer: z.boolean().default(false),
  reason: z.string().trim().min(1, 'Return reason is required').max(200),
  idempotencyKey: z.string().trim().max(80).optional(),
  items: z.array(PurchaseReturnLineInputSchema).min(1, 'Return must contain at least 1 item'),
});
export type CreatePurchaseReturnInput = z.infer<typeof CreatePurchaseReturnSchema>;

export const RecipeItemInputSchema = z.object({
  ingredientId: z.string().min(1, 'Ingredient is required'),
  quantityRequired: z.number().finite().positive('Quantity must be greater than zero'),
  skipOnDineIn: z.boolean().optional().default(false),
});

export const UpsertRecipeSchema = z.object({
  items: z.array(RecipeItemInputSchema),
});
export type UpsertRecipeInput = z.infer<typeof UpsertRecipeSchema>;

export const DeleteIngredientSchema = z.object({
  adminPassword: z.string().min(1, 'Admin password is required'),
});
export type DeleteIngredientInput = z.infer<typeof DeleteIngredientSchema>;

export const CreatePublicOrderSchema = z
  .object({
    fulfillmentType: z.nativeEnum(OnlineFulfillmentType),
    customerName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name too long'),
    customerPhone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]+/g, ''))
      .pipe(z.string().regex(/^(\+92|0)?3\d{9}$/, 'Enter a valid Pakistani mobile number')),
    deliveryAddress: z.string().trim().max(300, 'Delivery address too long').optional(),
    deliveryNotes: z.string().trim().max(250, 'Delivery notes too long').optional(),
    promoCode: z.string().trim().max(40, 'Promo code too long').optional(),
    idempotencyKey: z.string().uuid('Valid idempotency key is required'),
    items: z.array(OrderItemInputSchema).min(1, 'Order must contain at least 1 item'),
  })
  .superRefine((data, ctx) => {
    if (
      data.fulfillmentType === OnlineFulfillmentType.DELIVERY &&
      (!data.deliveryAddress || data.deliveryAddress.length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Delivery address must be at least 5 characters for delivery orders',
        path: ['deliveryAddress'],
      });
    }
  });
export type CreatePublicOrderInput = z.infer<typeof CreatePublicOrderSchema>;

export const BuddyRemoteConfigSchema = z.object({
  enabled: z.boolean().default(true),
  spotlightProductIds: z.array(z.string()).default([]),
  mostDemandingProductIds: z.array(z.string()).default([]),
  upsellThresholdRs: z.number().finite().nonnegative().default(1500),
  freeDeliveryThresholdRs: z.number().finite().nonnegative().max(100000).optional(),
  highMarginProductIds: z.array(z.string().min(1)).max(50).optional(),
  clearanceProductIds: z.array(z.string().min(1)).max(50).optional(),
  clearanceBadgeText: z.string().trim().max(40).optional(),
  tonePreset: z.enum(['FRIENDLY', 'CONCISE', 'PLAYFUL', 'PREMIUM']).optional(),
  maxNudgesPerSession: z.number().int().min(1).max(20).optional(),
  excludedCategoryIds: z.array(z.string().min(1)).max(50).optional(),
  excludedProductIds: z.array(z.string().min(1)).max(100).optional(),
  mixAutoBestsellersInTrending: z.boolean().optional(),
  moodProductIds: z
    .object({
      coffee: z.array(z.string().min(1)).max(30).optional(),
      fizz: z.array(z.string().min(1)).max(30).optional(),
      sweet: z.array(z.string().min(1)).max(30).optional(),
      savory: z.array(z.string().min(1)).max(30).optional(),
    })
    .optional(),
  filterProductIds: z
    .object({
      under500: z.array(z.string().min(1)).max(30).optional(),
      notTooSweet: z.array(z.string().min(1)).max(30).optional(),
      caffeineFree: z.array(z.string().min(1)).max(30).optional(),
    })
    .optional(),
  timeSlotProductIds: z
    .object({
      morning: z.array(z.string().min(1)).max(30).optional(),
      afternoon: z.array(z.string().min(1)).max(30).optional(),
      evening: z.array(z.string().min(1)).max(30).optional(),
      latenight: z.array(z.string().min(1)).max(30).optional(),
    })
    .optional(),
  groupDrinkProductIds: z.array(z.string().min(1)).max(50).optional(),
  groupTreatProductIds: z.array(z.string().min(1)).max(50).optional(),
  groupPlanCounts: z
    .object({
      solo: z.object({ drinks: z.number().int().min(0).max(10).optional(), treats: z.number().int().min(0).max(10).optional() }).optional(),
      duo: z.object({ drinks: z.number().int().min(0).max(10).optional(), treats: z.number().int().min(0).max(10).optional() }).optional(),
      squad: z.object({ drinks: z.number().int().min(0).max(12).optional(), treats: z.number().int().min(0).max(12).optional() }).optional(),
      party: z.object({ drinks: z.number().int().min(0).max(20).optional(), treats: z.number().int().min(0).max(20).optional() }).optional(),
    })
    .optional(),
  upsellProductIds: z.array(z.string().min(1)).max(50).optional(),
  ambientMessages: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  showAmbientProductImages: z.boolean().optional(),
  ambientImageProductIds: z.array(z.string().min(1)).max(50).optional(),
});
export type BuddyRemoteConfig = z.infer<typeof BuddyRemoteConfigSchema>;

export const UpdateWebsiteConfigSchema = z.object({
  isPaused: z.boolean(),
  flatDeliveryFee: z.number().finite('Delivery fee must be a valid number').nonnegative('Delivery fee must be non-negative'),
  couponsEnabled: z.boolean(),
  cafePhone: z.string().trim().max(30, 'Phone number too long').optional().nullable(),
  buddyConfig: BuddyRemoteConfigSchema.optional().nullable(),
});
export type UpdateWebsiteConfigInput = z.infer<typeof UpdateWebsiteConfigSchema>;

export const CreateCarouselSlideSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120, 'Title too long'),
  subtitle: z.string().trim().max(250, 'Subtitle too long').optional().nullable(),
  linkUrl: z
    .string()
    .trim()
    .max(300, 'Link URL too long')
    .refine(
      (val) => val === '' || (val.startsWith('/') && !val.startsWith('//')) || /^https?:\/\//i.test(val),
      'Link URL must start with http://, https://, or /'
    )
    .optional()
    .nullable(),
  sortOrder: z.number().int().nonnegative().optional(),
  isActive: z.boolean().optional(),
});
export type CreateCarouselSlideInput = z.infer<typeof CreateCarouselSlideSchema>;

export const UpdateCarouselSlideSchema = CreateCarouselSlideSchema.partial();
export type UpdateCarouselSlideInput = z.infer<typeof UpdateCarouselSlideSchema>;

export const RejectOnlineOrderSchema = z.object({
  reason: z.string().trim().min(1, 'Rejection reason is required').max(120, 'Reason too long'),
});
export type RejectOnlineOrderInput = z.infer<typeof RejectOnlineOrderSchema>;

