import { Router, RequestHandler } from 'express';
import {
  login,
  verifyAdminPassword,
  getStaffUsers,
  createStaffUser,
} from '../controllers/authController.js';
import {
  getShiftHistory,
  getAnalyticsSummary,
  updateStaffUser,
  toggleUserStatus,
  adjustInventory,
  createIngredient,
  deleteIngredient,
  getIngredientLogs,
  getSuppliers,
  createSupplier,
  getVariantRecipe,
  upsertVariantRecipe,
} from '../controllers/adminController.js';
import {
  createPurchaseInvoice,
  getNextPurchaseNumber,
  getPurchaseInvoices,
  getPurchaseInvoiceDetail,
  voidPurchaseInvoice,
  recordVendorPayment,
  createPurchaseReturn,
  getVendorPayments,
  getVendorAccountsSummary,
  updateSupplier,
  setVendorOpeningBalance,
  getVendorLedger,
} from '../controllers/vendorController.js';
import {
  openShift,
  getActiveShift,
  recordCashMovement,
  closeShift,
  deleteShift,
} from '../controllers/shiftController.js';
import {
  getMenu,
  toggleAvailability,
  getInventoryStatus,
  uploadProductImage,
  removeProductImage,
  createCategory,
  updateCategory,
  deleteCategory,
  createProduct,
  updateProduct,
  deleteProduct,
  getModifierGroups,
  createModifierGroup,
  updateModifierGroup,
  deleteModifierGroup,
  createModifier,
  updateModifier,
  deleteModifier,
  assignModifierGroupToCategories,
} from '../controllers/menuController.js';
import {
  getTables,
  createTable,
  updateTable,
  deleteTable,
} from '../controllers/tableController.js';
import {
  getPromotions,
  createPromotion,
  updatePromotion,
  deletePromotion,
} from '../controllers/promotionController.js';
import {
  getLoyaltyConfig,
  updateLoyaltyConfig,
  getCustomers,
  lookupCustomerByPhone,
} from '../controllers/loyaltyController.js';
import {
  getTaxConfig,
  updateTaxConfig,
} from '../controllers/taxController.js';
import {
  getPublicConfig,
  updateWebsiteConfig,
  toggleWebsitePause,
  uploadWebsiteProductImage,
  removeWebsiteProductImage,
  uploadCategoryBanner,
  removeCategoryBanner,
  listCarouselSlides,
  createCarouselSlide,
  updateCarouselSlide,
  deleteCarouselSlide,
  uploadCarouselSlideImage,
  getBuddyRoiReport,
} from '../controllers/websiteController.js';
import {
  createPublicOrder,
  getPublicOrderStatus,
} from '../controllers/publicOrderController.js';
import { uploadProductImageMiddleware } from '../middleware/upload.js';
import {
  createOrder,
  punchOrder,
  markOrderReady,
  markOrderCollected,
  dispatchOrder,
  addOrderItems,
  editOrderItems,
  collectPayment,
  cancelOrder,
  getOrders,
  getActiveOrders,
  getShiftOrders,
  getOrderKOTPrint,
  getOrderReceiptPrint,
} from '../controllers/orderController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  authRateLimiter,
  publicOrderRateLimiter,
  publicTrackingRateLimiter,
} from '../middleware/rateLimit.js';
import { UserRole } from '@fizz-and-brew/shared';

const router = Router();

// Wrap all async route handlers so unhandled DB/runtime errors forward to Express error middleware instead of hanging
const wrapAsync = (fn: RequestHandler): RequestHandler => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

for (const method of ['get', 'post', 'put', 'delete', 'patch'] as const) {
  const orig = router[method].bind(router);
  (router as any)[method] = (path: string, ...handlers: RequestHandler[]) =>
    orig(path, ...handlers.map((h) => (h.length === 4 ? h : wrapAsync(h))));
}

// --- Auth Routes ---
router.post('/auth/login', authRateLimiter, login);
router.post('/auth/verify-admin-password', authRateLimiter, requireAuth, verifyAdminPassword);

// --- Staff Management (Super Admin only) ---
router.get('/users', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getStaffUsers);
router.post('/users', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createStaffUser);

// --- Super Admin Portal & Auditing Routes ---
router.get('/admin/shifts/history', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getShiftHistory);
router.delete('/admin/shifts/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteShift);
router.get('/admin/analytics/summary', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getAnalyticsSummary);
router.put('/admin/users/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateStaffUser);
router.post('/admin/users/:id/toggle', requireAuth, requireRole([UserRole.SUPER_ADMIN]), toggleUserStatus);
router.post('/admin/inventory/adjust', requireAuth, requireRole([UserRole.SUPER_ADMIN]), adjustInventory);
router.post('/admin/inventory/ingredients', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createIngredient);
router.delete('/admin/inventory/ingredients/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteIngredient);
router.get('/admin/inventory/:ingredientId/logs', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getIngredientLogs);
router.get('/admin/suppliers', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getSuppliers);
router.post('/admin/suppliers', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createSupplier);
router.put('/admin/suppliers/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateSupplier);
router.get('/admin/vendors/accounts', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getVendorAccountsSummary);
router.get('/admin/vendors/payments', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getVendorPayments);
router.post('/admin/vendors/:id/opening-balance', requireAuth, requireRole([UserRole.SUPER_ADMIN]), setVendorOpeningBalance);
router.get('/admin/vendors/:id/ledger', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getVendorLedger);
router.post('/admin/vendors/:id/payments', requireAuth, requireRole([UserRole.SUPER_ADMIN]), recordVendorPayment);
router.post('/admin/vendors/:id/returns', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createPurchaseReturn);
router.post('/admin/purchases', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createPurchaseInvoice);
router.get('/admin/purchases/next-number', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getNextPurchaseNumber);
router.get('/admin/purchases', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getPurchaseInvoices);
router.get('/admin/purchases/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getPurchaseInvoiceDetail);
router.post('/admin/purchases/:id/void', requireAuth, requireRole([UserRole.SUPER_ADMIN]), voidPurchaseInvoice);
router.get('/admin/recipes/:variantId', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getVariantRecipe);
router.put('/admin/recipes/:variantId', requireAuth, requireRole([UserRole.SUPER_ADMIN]), upsertVariantRecipe);

// --- Shift & Petty Cash Routes ---
router.post('/shifts/open', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), openShift);
router.get('/shifts/active', requireAuth, getActiveShift);
router.post('/shifts/cash-movement', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), recordCashMovement);
router.post('/shifts/close', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), closeShift);

// --- Menu & Catalog Routes ---
router.get('/menu', getMenu);
router.post('/menu/availability', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), toggleAvailability);
router.post('/menu/products/:id/upload-image', requireAuth, requireRole([UserRole.SUPER_ADMIN]), uploadProductImageMiddleware.single('image'), uploadProductImage);
router.delete('/menu/products/:id/image', requireAuth, requireRole([UserRole.SUPER_ADMIN]), removeProductImage);
router.get('/inventory', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), getInventoryStatus);

// Category & Product Management (Super Admin)
router.post('/menu/categories', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createCategory);
router.put('/menu/categories/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateCategory);
router.delete('/menu/categories/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteCategory);
router.post('/menu/products', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createProduct);
router.put('/menu/products/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateProduct);
router.delete('/menu/products/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteProduct);

// Modifier Groups & Modifiers (Add-ons & Toppings)
router.get('/menu/modifier-groups', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getModifierGroups);
router.post('/menu/modifier-groups', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createModifierGroup);
router.put('/menu/modifier-groups/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateModifierGroup);
router.delete('/menu/modifier-groups/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteModifierGroup);
router.post('/menu/modifier-groups/:id/modifiers', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createModifier);
router.put('/menu/modifiers/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateModifier);
router.delete('/menu/modifiers/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteModifier);
router.put('/menu/modifier-groups/:id/assign', requireAuth, requireRole([UserRole.SUPER_ADMIN]), assignModifierGroupToCategories);

// --- Dining Tables Management ---
router.get('/tables', requireAuth, getTables);
router.post('/tables', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createTable);
router.put('/tables/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateTable);
router.delete('/tables/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteTable);

// --- Coupons / Promotions Management ---
router.get('/promotions', requireAuth, getPromotions);
router.post('/promotions', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createPromotion);
router.put('/promotions/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updatePromotion);
router.delete('/promotions/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deletePromotion);

import {
  getBackupConfig,
  updateBackupConfig,
  triggerManualBackup,
  triggerCronBackup,
  downloadBackup,
  getBackupHistory,
  restoreBackup,
} from '../controllers/backup.controller.js';

// --- Customer Loyalty & Lookup Routes ---
router.get('/loyalty/config', requireAuth, getLoyaltyConfig);
router.put('/loyalty/config', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateLoyaltyConfig);
router.get('/customers', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN, UserRole.WAITER]), getCustomers);
router.get('/customers/lookup', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN, UserRole.WAITER]), lookupCustomerByPhone);

// --- Tax Settings Routes ---
router.get('/tax/config', requireAuth, getTaxConfig);
router.put('/tax/config', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateTaxConfig);

// --- Public & Website Config Routes ---
router.get('/public/config', getPublicConfig);
router.post('/public/orders', publicOrderRateLimiter, createPublicOrder);
router.get('/public/orders/:orderNumber', publicTrackingRateLimiter, getPublicOrderStatus);
router.put('/admin/website/config', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateWebsiteConfig);
router.get('/admin/website/buddy-report', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getBuddyRoiReport);
router.post('/admin/website/pause', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), toggleWebsitePause);
router.post('/admin/website/products/:id/image', requireAuth, requireRole([UserRole.SUPER_ADMIN]), uploadProductImageMiddleware.single('image'), uploadWebsiteProductImage);
router.delete('/admin/website/products/:id/image', requireAuth, requireRole([UserRole.SUPER_ADMIN]), removeWebsiteProductImage);
router.post('/admin/website/categories/:id/banner', requireAuth, requireRole([UserRole.SUPER_ADMIN]), uploadProductImageMiddleware.single('image'), uploadCategoryBanner);
router.delete('/admin/website/categories/:id/banner', requireAuth, requireRole([UserRole.SUPER_ADMIN]), removeCategoryBanner);
router.get('/admin/website/carousels', requireAuth, requireRole([UserRole.SUPER_ADMIN]), listCarouselSlides);
router.post('/admin/website/carousels', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createCarouselSlide);
router.put('/admin/website/carousels/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateCarouselSlide);
router.delete('/admin/website/carousels/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteCarouselSlide);
router.post('/admin/website/carousels/:id/image', requireAuth, requireRole([UserRole.SUPER_ADMIN]), uploadProductImageMiddleware.single('image'), uploadCarouselSlideImage);

// --- Order Routes ---
router.post('/orders', requireAuth, createOrder);
router.get('/orders', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), getOrders);
router.get('/orders/active', requireAuth, getActiveOrders);
router.get('/orders/shift', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), getShiftOrders);
router.get('/orders/:id/escpos/kot', requireAuth, getOrderKOTPrint);
router.get('/orders/:id/escpos/receipt', requireAuth, getOrderReceiptPrint);
router.post('/orders/:id/punch', requireAuth, punchOrder);
router.post('/orders/:id/items', requireAuth, addOrderItems);
router.put('/orders/:id/items', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN, UserRole.WAITER]), editOrderItems);
router.post('/orders/:id/ready', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), markOrderReady);
router.post('/orders/:id/collect', requireAuth, markOrderCollected);
router.post('/orders/:id/dispatch', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), dispatchOrder);
router.post('/orders/:id/pay', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), collectPayment);
router.post('/orders/:id/cancel', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), cancelOrder);

// --- Database Backup Routes ---
router.get('/cron/backup', triggerCronBackup);
router.get('/admin/backup/config', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getBackupConfig);
router.put('/admin/backup/config', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateBackupConfig);
router.post('/admin/backup/run', requireAuth, requireRole([UserRole.SUPER_ADMIN]), triggerManualBackup);
router.get('/admin/backup/download', requireAuth, requireRole([UserRole.SUPER_ADMIN]), downloadBackup);
router.get('/admin/backup/history', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getBackupHistory);
router.post('/admin/backup/restore', authRateLimiter, requireAuth, requireRole([UserRole.SUPER_ADMIN]), restoreBackup);

export default router;

