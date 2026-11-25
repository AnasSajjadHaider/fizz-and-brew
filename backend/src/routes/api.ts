import { Router } from 'express';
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
  getIngredientLogs,
  getSuppliers,
  createSupplier,
  getVariantRecipe,
  upsertVariantRecipe,
} from '../controllers/adminController.js';
import {
  openShift,
  getActiveShift,
  recordCashMovement,
  closeShift,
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
import { uploadProductImageMiddleware } from '../middleware/upload.js';
import {
  createOrder,
  punchOrder,
  collectPayment,
  cancelOrder,
  getOrders,
  getActiveOrders,
  getOrderKOTPrint,
  getOrderReceiptPrint,
} from '../controllers/orderController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { UserRole } from '@fizz-and-brew/shared';

const router = Router();

// --- Auth Routes ---
router.post('/auth/login', login);
router.post('/auth/verify-admin-password', verifyAdminPassword);

// --- Staff Management (Super Admin only) ---
router.get('/users', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getStaffUsers);
router.post('/users', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createStaffUser);

// --- Super Admin Portal & Auditing Routes ---
router.get('/admin/shifts/history', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getShiftHistory);
router.get('/admin/analytics/summary', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getAnalyticsSummary);
router.put('/admin/users/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateStaffUser);
router.post('/admin/users/:id/toggle', requireAuth, requireRole([UserRole.SUPER_ADMIN]), toggleUserStatus);
router.post('/admin/inventory/adjust', requireAuth, requireRole([UserRole.SUPER_ADMIN]), adjustInventory);
router.post('/admin/inventory/ingredients', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createIngredient);
router.get('/admin/inventory/:ingredientId/logs', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getIngredientLogs);
router.get('/admin/suppliers', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getSuppliers);
router.post('/admin/suppliers', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createSupplier);
router.get('/admin/recipes/:variantId', requireAuth, requireRole([UserRole.SUPER_ADMIN]), getVariantRecipe);
router.put('/admin/recipes/:variantId', requireAuth, requireRole([UserRole.SUPER_ADMIN]), upsertVariantRecipe);

// --- Shift & Petty Cash Routes ---
router.post('/shifts/open', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), openShift);
router.get('/shifts/active', requireAuth, getActiveShift);
router.post('/shifts/cash-movement', requireAuth, recordCashMovement);
router.post('/shifts/close', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), closeShift);

// --- Menu & Catalog Routes ---
router.get('/menu', getMenu);
router.post('/menu/availability', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), toggleAvailability);
router.post('/menu/products/:id/upload-image', requireAuth, requireRole([UserRole.SUPER_ADMIN]), uploadProductImageMiddleware.single('image'), uploadProductImage);
router.delete('/menu/products/:id/image', requireAuth, requireRole([UserRole.SUPER_ADMIN]), removeProductImage);
router.get('/inventory', requireAuth, getInventoryStatus);

// Category & Product Management (Super Admin)
router.post('/menu/categories', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createCategory);
router.put('/menu/categories/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateCategory);
router.delete('/menu/categories/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteCategory);
router.post('/menu/products', requireAuth, requireRole([UserRole.SUPER_ADMIN]), createProduct);
router.put('/menu/products/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateProduct);
router.delete('/menu/products/:id', requireAuth, requireRole([UserRole.SUPER_ADMIN]), deleteProduct);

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

// --- Customer Loyalty & Lookup Routes ---
router.get('/loyalty/config', requireAuth, getLoyaltyConfig);
router.put('/loyalty/config', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateLoyaltyConfig);
router.get('/customers', requireAuth, getCustomers);
router.get('/customers/lookup', requireAuth, lookupCustomerByPhone);

// --- Tax Settings Routes ---
router.get('/tax/config', requireAuth, getTaxConfig);
router.put('/tax/config', requireAuth, requireRole([UserRole.SUPER_ADMIN]), updateTaxConfig);

// --- Order Routes ---
router.post('/orders', requireAuth, createOrder);
router.get('/orders', requireAuth, getOrders);
router.get('/orders/active', requireAuth, getActiveOrders);
router.get('/orders/:id/escpos/kot', requireAuth, getOrderKOTPrint);
router.get('/orders/:id/escpos/receipt', requireAuth, getOrderReceiptPrint);
router.post('/orders/:id/punch', requireAuth, punchOrder);
router.post('/orders/:id/pay', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), collectPayment);
router.post('/orders/:id/cancel', requireAuth, cancelOrder);

export default router;

