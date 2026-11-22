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
} from '../controllers/menuController.js';
import { uploadProductImageMiddleware } from '../middleware/upload.js';
import {
  createOrder,
  punchOrder,
  collectPayment,
  cancelOrder,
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

// --- Order Routes ---
router.post('/orders', requireAuth, createOrder);
router.get('/orders/active', requireAuth, getActiveOrders);
router.get('/orders/:id/escpos/kot', requireAuth, getOrderKOTPrint);
router.get('/orders/:id/escpos/receipt', requireAuth, getOrderReceiptPrint);
router.post('/orders/:id/punch', requireAuth, punchOrder);
router.post('/orders/:id/pay', requireAuth, requireRole([UserRole.COUNTER, UserRole.SUPER_ADMIN]), collectPayment);
router.post('/orders/:id/cancel', requireAuth, cancelOrder);

export default router;

