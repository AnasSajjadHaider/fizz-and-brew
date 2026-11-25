import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, FileText, LogOut, Shield, AlertTriangle, Clock } from 'lucide-react';
import { CategoryHeroCard } from '../components/pos/CategoryHeroCard';
import { ProductCard } from '../components/pos/ProductCard';
import { OrderReceiptPanel, ActiveCouponOption, CartDiscountMode } from '../components/pos/OrderReceiptPanel';
import { TenderModal } from '../components/TenderModal';
import { CustomerModal } from '../components/CustomerModal';
import { ShiftModal } from '../components/ShiftModal';
import { AdminPasswordModal } from '../components/AdminPasswordModal';
import { ThermalSlipModal } from '../components/ThermalSlipModal';
import { CartItem } from '../components/CartSidebar';
import { formatReceiptText, formatKotText } from '../services/receiptFormatter';
import type { PaperWidth } from '../services/printService';
import { api } from '../services/api';
import { displaySync } from '../services/displayChannel';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useShiftTimerDetails } from '../hooks/useShiftTimer';

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface Product {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  isKitchenItem: boolean;
  isAvailable: boolean;
  variants: ProductVariant[];
}

export interface Category {
  id: string;
  name: string;
  products: Product[];
}

interface CashierPOSProps {
  userRole?: string;
  onOpenAdmin?: () => void;
  onLogout?: () => void;
}

export const CashierPOS: React.FC<CashierPOSProps> = ({ userRole, onOpenAdmin, onLogout }) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = sessionStorage.getItem('fb_active_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY' | 'ONLINE'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState<string>('T-01');
  const [tables, setTables] = useState<Array<{ id: string; name: string; label: string }>>([]);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [activeShift, setActiveShift] = useState<any>(null);
  const shiftTimer = useShiftTimerDetails(activeShift?.startTime);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [activeCoupons, setActiveCoupons] = useState<ActiveCouponOption[]>([]);
  const [discountMode, setDiscountMode] = useState<CartDiscountMode>('NONE');
  const [selectedCouponId, setSelectedCouponId] = useState<string>('');
  const [manualDiscountValue, setManualDiscountValue] = useState<string>('');
  const [loyaltyInfo, setLoyaltyInfo] = useState<{
    loyaltyPoints: number;
    targetOrders: number;
    isRewardOrder: boolean;
    prizeName: string;
  } | null>(null);
  const [loyaltyRewardModal, setLoyaltyRewardModal] = useState<{
    isOpen: boolean;
    customerName: string;
    phone: string;
    prizeName: string;
    targetOrders: number;
  }>({ isOpen: false, customerName: '', phone: '', prizeName: '', targetOrders: 5 });
  const [customerSuggestions, setCustomerSuggestions] = useState<
    Array<{ id: string; name: string | null; phone: string | null; loyaltyPoints: number }>
  >([]);
  const [loyaltyTarget, setLoyaltyTarget] = useState<number>(5);
  const skipNextSearchRef = React.useRef(false);
  const [taxConfig, setTaxConfig] = useState<{
    isEnabled: boolean;
    cashRate: number;
    cardRate: number;
    taxLabel: string;
  }>({ isEnabled: true, cashRate: 15, cardRate: 8, taxLabel: 'SRB Tax' });

  // Sync draft cart to sessionStorage so accidental page refreshes do not lose pending items
  useEffect(() => {
    try {
      if (cartItems.length > 0) {
        sessionStorage.setItem('fb_active_cart', JSON.stringify(cartItems));
      } else {
        sessionStorage.removeItem('fb_active_cart');
      }
    } catch (err) {
      console.warn('Failed to sync active cart to sessionStorage:', err);
    }
  }, [cartItems]);

  // Modals state
  const [isTenderOpen, setIsTenderOpen] = useState(false);
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [isShiftOpen, setIsShiftOpen] = useState(false);
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [slipModal, setSlipModal] = useState<{
    isOpen: boolean;
    orderId?: string;
    type: 'RECEIPT' | 'KOT';
    initialText?: string;
    receiptData?: any;
  }>({ isOpen: false, type: 'RECEIPT' });

  const isAnyModalOpen = isTenderOpen || isCustomerOpen || isShiftOpen || isAdminAuthOpen || isLogoutConfirmOpen || slipModal.isOpen;

  // Load Menu, Shift, and Low Stock counts
  const loadInitialData = async () => {
    try {
      const menuData = await api.getMenu();
      if (menuData.categories && menuData.categories.length > 0) {
        setCategories(menuData.categories);
        setSelectedCategoryId(menuData.categories[0].id);
      }

      const shiftData = await api.getActiveShift();
      setActiveShift(shiftData.activeShift);
      if (!shiftData.activeShift || shiftData.activeShift.isStale) {
        setIsShiftOpen(true); // Prompt to open or reconcile stale shift
      }

      try {
        const tableRes = await api.getTables();
        if (tableRes.tables && tableRes.tables.length > 0) {
          setTables(tableRes.tables);
          if (!tableNumber) {
            setTableNumber(tableRes.tables[0].name);
          }
        }
      } catch (tableErr) {
        console.warn('Failed to load dining tables:', tableErr);
      }

      try {
        const promoRes = await api.getActivePromotions();
        setActiveCoupons(promoRes.promotions || []);
      } catch (promoErr) {
        console.warn('Failed to load active coupons:', promoErr);
      }

      try {
        const taxRes = await api.getTaxConfig();
        if (taxRes.config) {
          setTaxConfig(taxRes.config);
        }
      } catch (taxErr) {
        console.warn('Failed to load tax config:', taxErr);
      }
    } catch (err) {
      console.error('Failed to load initial POS data:', err);
    }
  };

  const handleLogoutClick = () => {
    if (activeShift) {
      setIsLogoutConfirmOpen(true);
    } else if (onLogout) {
      onLogout();
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Debounced live customer search by name or phone (for auto-populate dropdown)
  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }
    const q = (customerPhone.trim() || customerName.trim());
    if (q.length < 2) {
      setCustomerSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchCustomers(q);
        setLoyaltyTarget(res.targetOrders || 5);
        const exactPhone = customerPhone.replace(/[\s-]+/g, '').trim();
        const matches = (res.customers || []).filter(
          (c) => !(exactPhone && c.phone === exactPhone && customerName.trim() === (c.name || ''))
        );
        setCustomerSuggestions(matches.slice(0, 6));
      } catch {
        setCustomerSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [customerPhone, customerName]);

  const handleSelectCustomerSuggestion = (cust: {
    id: string;
    name: string | null;
    phone: string | null;
    loyaltyPoints: number;
  }) => {
    skipNextSearchRef.current = true;
    setCustomerSuggestions([]);
    setCustomerPhone(cust.phone || '');
    setCustomerName(cust.name || '');
  };

  // Debounced live loyalty lookup by customer phone
  useEffect(() => {
    const clean = customerPhone.replace(/[\s-]+/g, '').trim();
    if (clean.length < 7) {
      setLoyaltyInfo(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.lookupCustomerByPhone(clean);
        if (res.customer) {
          if (res.customer.name) {
            skipNextSearchRef.current = true;
            setCustomerName(res.customer.name);
          }
          setCustomerSuggestions([]);
          setLoyaltyInfo({
            loyaltyPoints: res.customer.loyaltyPoints,
            targetOrders: res.config.targetOrders,
            isRewardOrder: res.isRewardOrder,
            prizeName: res.config.prizeName,
          });
          if (res.isRewardOrder) {
            setLoyaltyRewardModal({
              isOpen: true,
              customerName: res.customer.name || clean,
              phone: clean,
              prizeName: res.config.prizeName,
              targetOrders: res.config.targetOrders,
            });
          }
        } else {
          setLoyaltyInfo({
            loyaltyPoints: 0,
            targetOrders: res.config.targetOrders,
            isRewardOrder: false,
            prizeName: res.config.prizeName,
          });
        }
      } catch {
        // Ignore transient lookup errors
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [customerPhone]);

  // Sync to Customer Display whenever cart changes
  const subtotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  const discount = (() => {
    if (subtotal <= 0 || discountMode === 'NONE') return 0;
    if (discountMode === 'COUPON') {
      const coupon = activeCoupons.find((c) => c.id === selectedCouponId);
      if (!coupon || (coupon.minOrderAmount > 0 && subtotal < coupon.minOrderAmount)) return 0;
      const raw = coupon.type === 'PERCENTAGE' ? (subtotal * coupon.value) / 100 : coupon.value;
      return Math.min(subtotal, Math.round(raw * 100) / 100);
    }
    const val = Number(manualDiscountValue);
    if (!Number.isFinite(val) || val <= 0) return 0;
    const raw = discountMode === 'PERCENTAGE' ? (subtotal * Math.min(val, 100)) / 100 : val;
    return Math.min(subtotal, Math.round(raw * 100) / 100);
  })();
  const netTotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const cartTaxRate = taxConfig.isEnabled && netTotal > 0 ? taxConfig.cashRate : 0;
  const cartTaxAmount = Math.round(((netTotal * cartTaxRate) / 100) * 100) / 100;
  const grandTotal = Math.round((netTotal + cartTaxAmount) * 100) / 100;

  const clearDiscountState = () => {
    setDiscountMode('NONE');
    setSelectedCouponId('');
    setManualDiscountValue('');
  };

  const buildOrderDiscountPayload = () => {
    if (discount <= 0) return {};
    if (discountMode === 'COUPON' && selectedCouponId) {
      return { promotionId: selectedCouponId };
    }
    if (discountMode === 'PERCENTAGE' || discountMode === 'FIXED_AMOUNT') {
      const val = Number(manualDiscountValue);
      if (Number.isFinite(val) && val > 0) {
        return {
          manualDiscountType: discountMode,
          manualDiscountValue: discountMode === 'PERCENTAGE' ? Math.min(val, 100) : val,
        };
      }
    }
    return {};
  };

  useEffect(() => {
    if (cartItems.length === 0) {
      displaySync.send({ type: 'IDLE' });
    } else {
      displaySync.send({
        type: 'CART_UPDATE',
        items: cartItems.map((i) => ({
          id: i.id,
          name: i.productName,
          variantName: i.variantName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          subtotal: i.subtotal,
          modifiers: i.modifiers.map((m) => m.name),
        })),
        subtotal,
        discount,
        total: grandTotal,
      });
    }
  }, [cartItems, subtotal, discount, grandTotal]);

  // Cart operations
  const handleSelectVariant = useCallback((product: Product, variant: ProductVariant) => {
    setCartItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.productVariantId === variant.id);
      if (existingIdx >= 0) {
        const copy = [...prev];
        const item = copy[existingIdx];
        const newQty = item.quantity + 1;
        copy[existingIdx] = {
          ...item,
          quantity: newQty,
          subtotal: newQty * item.unitPrice,
        };
        return copy;
      } else {
        return [
          ...prev,
          {
            id: `${variant.id}-${Date.now()}`,
            productVariantId: variant.id,
            productName: product.name,
            variantName: variant.name,
            quantity: 1,
            unitPrice: Number(variant.price),
            subtotal: Number(variant.price),
            modifiers: [],
            imageUrl: product.imageUrl,
          },
        ];
      }
    });
  }, []);

  const handleUpdateQuantity = (index: number, delta: number) => {
    setCartItems((prev) => {
      const copy = [...prev];
      const item = copy[index];
      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        copy.splice(index, 1);
      } else {
        copy[index] = {
          ...item,
          quantity: newQty,
          subtotal: newQty * item.unitPrice,
        };
      }
      return copy;
    });
  };

  const handleRemoveItem = (index: number) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Punch KOT (Kitchen / Barista ticket)
  const handlePunchKOT = async () => {
    if (cartItems.length === 0) return;
    const currentCart = [...cartItems];

    try {
      const res = await api.createOrder({
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        ...buildOrderDiscountPayload(),
        items: currentCart.map((i) => ({
          productVariantId: i.productVariantId,
          quantity: i.quantity,
          modifierIds: i.modifiers.map((m) => m.id),
        })),
      });

      await api.punchOrder(res.order.id);

      setCartItems([]);
      clearDiscountState();
      sessionStorage.removeItem('fb_active_cart');

      const savedWidth: PaperWidth = 80;

      const kotData = {
        tokenNumber: res.order.dailyTokenNumber,
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
        cashierName: activeShift?.cashierName || 'Cashier',
        items: currentCart.map((i) => ({
          name: i.productName,
          variantName: i.variantName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          subtotal: i.subtotal,
          modifiers: i.modifiers.map((m) => m.name),
          notes: i.notes,
        })),
        subtotal,
        discountAmount: discount,
        grandTotal,
      };

      const officialKot = formatKotText(kotData, savedWidth);

      setSlipModal({
        isOpen: true,
        type: 'KOT',
        orderId: res.order.id,
        initialText: officialKot,
        receiptData: kotData,
      });
    } catch (err: any) {
      console.error('KOT punch error:', err);
      alert('KOT Punch Error: ' + (err.message || 'Failed to punch order.'));
    }
  };

  // Complete Payment & Instant Subsecond Receipt
  const handleCompletePayment = async (
    paymentMethod: 'CASH' | 'CARD' | 'SPLIT',
    cashAmount: number,
    cardAmount: number,
    tendered: number
  ) => {
    const changeDue = tendered > cashAmount ? tendered - cashAmount : 0;
    const currentCart = [...cartItems];
    if (currentCart.length === 0) return;

    const currentSubtotal = subtotal;
    const currentDiscount = discount;
    const currentNetTotal = Math.max(0, Math.round((currentSubtotal - currentDiscount) * 100) / 100);
    const appliedTaxRate = !taxConfig.isEnabled || currentNetTotal <= 0
      ? 0
      : paymentMethod === 'CARD'
        ? taxConfig.cardRate
        : paymentMethod === 'SPLIT' && cardAmount > cashAmount
          ? taxConfig.cardRate
          : taxConfig.cashRate;
    const appliedTaxAmount = Math.round(((currentNetTotal * appliedTaxRate) / 100) * 100) / 100;
    const currentGrandTotal = Math.round((currentNetTotal + appliedTaxAmount) * 100) / 100;
    const currentOrderType = orderType;
    const currentTableNumber = orderType === 'DINE_IN' ? tableNumber : undefined;
    const currentCustomerName = customerName || undefined;
    const currentCustomerPhone = customerPhone || undefined;
    const discountPayload = buildOrderDiscountPayload();

    const savedWidth: PaperWidth = 80;

    const mappedItems = currentCart.map((i) => ({
      name: i.productName,
      variantName: i.variantName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: i.subtotal,
      modifiers: i.modifiers.map((m) => m.name),
      notes: i.notes,
    }));

    // Open Print Layout IMMEDIATELY (< 10ms) with single-source-of-truth shift token & invoice
    const optimisticToken = activeShift?.nextTokenNumber || 1;
    const optimisticReceiptInput = {
      invoiceNumber: activeShift?.nextInvoiceNumber || 'FB-1001',
      dailyTokenNumber: optimisticToken,
      orderType: currentOrderType,
      tableNumber: currentTableNumber,
      customerName: currentCustomerName,
      customerPhone: currentCustomerPhone,
      cashierName: activeShift?.cashierName || 'Cashier',
      items: mappedItems,
      subtotal: currentSubtotal,
      discountAmount: currentDiscount,
      taxRate: appliedTaxRate,
      taxAmount: appliedTaxAmount,
      grandTotal: currentGrandTotal,
      paymentMethod,
      amountPaidCash: cashAmount,
      amountPaidCard: cardAmount,
      cashTendered: tendered,
      changeDue,
    };

    setIsTenderOpen(false);
    setSlipModal({
      isOpen: true,
      type: 'RECEIPT',
      initialText: formatReceiptText(optimisticReceiptInput, savedWidth),
      receiptData: optimisticReceiptInput,
    });

    // Clear active cart immediately for next customer
    setCartItems([]);
    clearDiscountState();
    setCustomerPhone('');
    setCustomerName('');
    setLoyaltyInfo(null);
    sessionStorage.removeItem('fb_active_cart');

    try {
      const res = await api.createOrder({
        orderType: currentOrderType,
        tableNumber: currentTableNumber,
        customerName: currentCustomerName,
        customerPhone: currentCustomerPhone,
        ...discountPayload,
        items: currentCart.map((i) => ({
          productVariantId: i.productVariantId,
          quantity: i.quantity,
          modifierIds: i.modifiers.map((m) => m.id),
        })),
      });

      const paidRes = await api.collectPayment(res.order.id, {
        paymentMethod,
        amountPaidCash: cashAmount,
        amountPaidCard: cardAmount,
        amountPaidDigital: 0,
        cashTendered: tendered,
      });

      const finalReceiptInput = {
        ...optimisticReceiptInput,
        invoiceNumber: paidRes.order.invoiceNumber,
        dailyTokenNumber: paidRes.order.dailyTokenNumber,
      };

      setSlipModal((prev) =>
        prev.isOpen
          ? {
              ...prev,
              orderId: res.order.id,
              initialText: formatReceiptText(finalReceiptInput, savedWidth),
              receiptData: finalReceiptInput,
            }
          : prev
      );

      displaySync.send({
        type: 'ORDER_PAID',
        tokenNumber: paidRes.order.dailyTokenNumber,
        changeDue: Number(paidRes.order.changeDue || 0),
        total: currentGrandTotal,
      });

      const updatedShift = await api.getActiveShift();
      setActiveShift(updatedShift.activeShift);
    } catch (err: any) {
      setSlipModal({ isOpen: false, type: 'RECEIPT' });
      console.error('Payment collection error:', err);
      alert('Order Error: ' + (err.message || 'Please check if shift register is open before placing orders.'));
    }
  };

  // Keyboard navigation shortcuts
  useKeyboardNav(
    {
      onPay: () => {
        if (cartItems.length > 0) setIsTenderOpen(true);
      },
      onPunchKOT: () => {
        if (cartItems.length > 0) handlePunchKOT();
      },
      onCustomer: () => setIsCustomerOpen(true),
      onShift: () => setIsShiftOpen(true),
      onEscape: () => {
        setIsTenderOpen(false);
        setIsCustomerOpen(false);
        setIsShiftOpen(false);
        setIsAdminAuthOpen(false);
      },
    },
    isAnyModalOpen
  );

  // Filtered Products Calculation
  const activeCategory = categories.find((c) => c.id === selectedCategoryId) || categories[0];
  
  const displayedProducts = useMemo(() => {
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      return categories.flatMap((cat) =>
        cat.products.filter((p) => p.name.toLowerCase().includes(q))
      );
    }
    return activeCategory ? activeCategory.products : [];
  }, [categories, activeCategory, searchQuery]);

  // Current Live Date formatting (matching reference header)
  const formattedLiveDate = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, []);

  return (
    <div className="h-screen w-screen bg-cafe-bg p-4 flex gap-4 overflow-hidden font-sans select-none relative">
      {/* ========================================================
          BACKGROUND WATERMARK LOGO (50% Opacity)
          ======================================================== */}
      <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden">
        <img
          src="/logo.png"
          alt="Fizz & Brew Watermark"
          className="w-[450px] sm:w-[600px] md:w-[750px] lg:w-[850px] max-w-[85vw] max-h-[85vh] object-contain opacity-50 select-none mix-blend-multiply transition-opacity"
        />
      </div>

      {/* ========================================================
          LEFT STAGE (~72%): Header, Search, Categories, Product Grid
          ======================================================== */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden gap-3.5 relative z-10">
        {/* 1. TOP HEADER BAR */}
        <header className="h-14 flex items-center justify-between shrink-0 px-1">
          {/* Brand Identity & Live Date */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Fizz & Brew Logo"
                className="w-11 h-11 rounded-2xl object-contain drop-shadow-xs shrink-0"
              />
              <div>
                <h1 className="font-black text-lg md:text-xl text-cafe-black leading-none tracking-tight">
                  Fizz & Brew
                </h1>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-400">
                  The Spot For Chill
                </span>
              </div>
            </div>

            <div className="h-6 w-px bg-zinc-300 hidden md:block" />

            <span className="text-xs font-semibold text-zinc-500 hidden md:block">
              {formattedLiveDate}
            </span>
          </div>

          {/* Telemetry, Reports, Cashier Profile */}
          <div className="flex items-center gap-2.5">
            {/* Live Shift Timer Badge */}
            <button
              type="button"
              onClick={() => setIsShiftOpen(true)}
              title={activeShift ? "Register is OPEN. Click to view Shift Report (F2)" : "Register is CLOSED. Click to open Shift"}
              className={`h-9 px-3.5 rounded-full border text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer ${
                activeShift
                  ? shiftTimer.isStale
                    ? 'bg-red-50 border-red-300 text-red-700'
                    : shiftTimer.isExtended
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-cafe-border text-cafe-black hover:bg-zinc-50'
                  : 'bg-red-50 border-red-200 text-red-600'
              }`}
            >
              <Clock size={14} className={activeShift ? (shiftTimer.isStale ? 'text-red-500' : 'text-green-600 animate-pulse') : 'text-red-500'} />
              <span>
                {activeShift ? `Shift: ${shiftTimer.elapsed}` : 'Shift Closed'}
              </span>
            </button>

            {/* Orders Badge */}
            <div className="h-9 px-3.5 rounded-full bg-white border border-cafe-border text-xs font-bold text-cafe-black shadow-2xs flex items-center gap-1.5">
              <span>Orders:</span>
              <span className="font-extrabold text-cafe-black px-1.5 py-0.5 rounded-full bg-zinc-100 text-[11px]">
                {activeShift?.ordersCount || 0}
              </span>
            </div>

            {/* Shift / Report Button */}
            <button
              type="button"
              onClick={() => setIsShiftOpen(true)}
              className="h-9 px-3.5 rounded-full bg-white border border-cafe-border hover:bg-zinc-50 text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
            >
              <FileText size={14} />
              <span>Report</span>
            </button>

            {/* Admin Console Pill (Super Admin only) */}
            {userRole === 'SUPER_ADMIN' && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="h-9 px-3.5 rounded-full bg-zinc-900 text-white hover:bg-black text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Shield size={14} />
                <span>Admin</span>
              </button>
            )}

            {/* Cashier / Admin Profile Badge */}
            <div
              className="h-9 px-3 rounded-full bg-white border border-cafe-border shadow-2xs flex items-center gap-2"
              title={`${activeShift?.cashierName || 'Cashier'} — ${activeShift ? 'Register Open' : 'Register Closed'}`}
            >
              <div className="w-6 h-6 rounded-full bg-cafe-black text-cafe-bg font-black text-[11px] flex items-center justify-center shrink-0">
                {activeShift?.cashierName ? activeShift.cashierName[0].toUpperCase() : 'A'}
              </div>
              <span className="text-xs font-bold text-cafe-black hidden sm:inline">
                {activeShift?.cashierName || (userRole === 'SUPER_ADMIN' ? 'Super Admin' : 'Cashier')}
              </span>
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${activeShift ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]' : 'bg-zinc-300'}`}
              />
            </div>

            {/* Logout button */}
            {onLogout && (
              <button
                type="button"
                onClick={handleLogoutClick}
                title="Logout"
                className="w-9 h-9 rounded-full bg-white border border-cafe-border hover:bg-red-50 hover:text-red-600 flex items-center justify-center text-zinc-500 cursor-pointer shadow-2xs transition-colors"
              >
                <LogOut size={15} />
              </button>
            )}
          </div>
        </header>

        {/* 2. FULL-WIDTH PILL SEARCH BAR */}
        <div className="w-full relative shrink-0">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search drinks, frappes, shakes, mocktails, falooda..."
            className="w-full h-11 pl-11 pr-12 rounded-full border border-cafe-border bg-white text-xs md:text-sm font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black shadow-2xs placeholder:text-zinc-400 transition-colors"
          />
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-zinc-100 text-[11px] font-bold text-zinc-400 border border-zinc-200 select-none">
            ⌘ / F3
          </div>
        </div>

        {/* 3. HERO CATEGORY CARDS STRIP */}
        <div className="flex items-center gap-3 overflow-x-auto pb-1 scrollbar-none shrink-0">
          {categories.map((cat) => {
            const isSelected = cat.id === selectedCategoryId && searchQuery.trim().length === 0;
            const itemCount = cat.products.length;
            // Decision Q3: Any Item Out of Stock triggers alert
            const isCategoryLowStock = cat.products.some(
              (p) => !p.isAvailable || p.variants.some((v) => !v.isAvailable)
            );

            return (
              <CategoryHeroCard
                key={cat.id}
                id={cat.id}
                name={cat.name}
                itemCount={itemCount}
                isSelected={isSelected}
                isLowStock={isCategoryLowStock}
                onSelect={() => {
                  setSelectedCategoryId(cat.id);
                  setSearchQuery('');
                }}
              />
            );
          })}
        </div>

        {/* 4. PRODUCT MATRIX GRID */}
        <div className="flex-1 overflow-y-auto pr-1 pb-2">
          {displayedProducts.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white/60 p-6 text-center">
              <p className="font-extrabold text-sm text-zinc-600">No drinks found</p>
              <p className="text-xs text-zinc-400 mt-1">
                {searchQuery ? `No menu item matches "${searchQuery}"` : 'This category has no items yet.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
              {displayedProducts.map((prod) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  categoryName={activeCategory?.name || ''}
                  onSelectVariant={handleSelectVariant}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* ========================================================
          MOBILE BOTTOM FLOATING CART PILL (< lg screens)
          ======================================================== */}
      {cartItems.length > 0 && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30 animate-in slide-in-from-bottom duration-200">
          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="w-full h-12 rounded-full bg-cafe-black text-white px-5 flex items-center justify-between font-extrabold text-xs sm:text-sm shadow-2xl cursor-pointer active:scale-98 transition-transform"
          >
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-white/20 text-[11px] flex items-center justify-center font-black">
                {cartItems.reduce((s, i) => s + i.quantity, 0)}
              </span>
              <span>View Receipt Cart</span>
            </div>
            <span>Rs. {grandTotal} →</span>
          </button>
        </div>
      )}

      {/* ========================================================
          RIGHT COLUMN (~28%): Sticky Receipt Cart Sidebar
          Desktop (lg:block) + Slide-over Drawer (< lg)
          ======================================================== */}
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block h-full shrink-0 relative z-10">
        <OrderReceiptPanel
          receiptNumber={activeShift?.nextTokenNumber || '1'}
          orderType={orderType}
          onToggleOrderType={setOrderType}
          tableNumber={tableNumber}
          onChangeTableNumber={setTableNumber}
          availableTables={tables}
          customerName={customerName}
          onChangeCustomerName={setCustomerName}
          customerPhone={customerPhone}
          onChangeCustomerPhone={setCustomerPhone}
          loyaltyInfo={loyaltyInfo}
          customerSuggestions={customerSuggestions}
          loyaltyTarget={loyaltyTarget}
          onSelectCustomerSuggestion={handleSelectCustomerSuggestion}
          items={cartItems}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          subtotal={subtotal}
          discount={discount}
          taxRate={cartTaxRate}
          taxAmount={cartTaxAmount}
          grandTotal={grandTotal}
          activeCoupons={activeCoupons}
          discountMode={discountMode}
          selectedCouponId={selectedCouponId}
          manualDiscountValue={manualDiscountValue}
          onChangeDiscountMode={(mode) => {
            setDiscountMode(mode);
            if (mode === 'NONE') clearDiscountState();
          }}
          onSelectCoupon={setSelectedCouponId}
          onChangeManualDiscount={setManualDiscountValue}
          onClearDiscount={clearDiscountState}
          onOpenPay={() => {
            if (cartItems.length > 0) setIsTenderOpen(true);
          }}
          onVoidCart={() => setIsAdminAuthOpen(true)}
        />
      </div>

      {/* Mobile/Tablet Slide-over Drawer (< lg) */}
      {isMobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
          <div className="w-full max-w-sm h-full p-3 animate-in slide-in-from-right duration-200">
            <OrderReceiptPanel
              receiptNumber={activeShift?.nextTokenNumber || '1'}
              orderType={orderType}
              onToggleOrderType={setOrderType}
              tableNumber={tableNumber}
              onChangeTableNumber={setTableNumber}
              availableTables={tables}
              customerName={customerName}
              onChangeCustomerName={setCustomerName}
              customerPhone={customerPhone}
              onChangeCustomerPhone={setCustomerPhone}
              loyaltyInfo={loyaltyInfo}
              customerSuggestions={customerSuggestions}
              loyaltyTarget={loyaltyTarget}
              onSelectCustomerSuggestion={handleSelectCustomerSuggestion}
              items={cartItems}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              subtotal={subtotal}
              discount={discount}
              grandTotal={grandTotal}
              activeCoupons={activeCoupons}
              discountMode={discountMode}
              selectedCouponId={selectedCouponId}
              manualDiscountValue={manualDiscountValue}
              onChangeDiscountMode={(mode) => {
                setDiscountMode(mode);
                if (mode === 'NONE') clearDiscountState();
              }}
              onSelectCoupon={setSelectedCouponId}
              onChangeManualDiscount={setManualDiscountValue}
              onClearDiscount={clearDiscountState}
              onOpenPay={() => {
                setIsMobileCartOpen(false);
                if (cartItems.length > 0) setIsTenderOpen(true);
              }}
              onVoidCart={() => setIsAdminAuthOpen(true)}
              onToggleCollapse={() => setIsMobileCartOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ========================================================
          MODALS & PRINT DIALOGS
          ======================================================== */}
      <TenderModal
        isOpen={isTenderOpen}
        grandTotal={grandTotal}
        netTotal={netTotal}
        taxConfig={taxConfig}
        onClose={() => setIsTenderOpen(false)}
        onCompletePayment={handleCompletePayment}
      />

      <CustomerModal
        isOpen={isCustomerOpen}
        initialName={customerName}
        initialPhone={customerPhone}
        onClose={() => setIsCustomerOpen(false)}
        onSave={(name, phone) => {
          setCustomerName(name || '');
          setCustomerPhone(phone || '');
          setIsCustomerOpen(false);
        }}
      />

      <ShiftModal
        isOpen={isShiftOpen}
        activeShift={activeShift}
        onClose={() => setIsShiftOpen(false)}
        onOpenShift={async (openingFloat) => {
          const res = await api.openShift({ openingFloat });
          setActiveShift(res.activeShift || res.shift);
          setIsShiftOpen(false);
        }}
        onRecordCashMovement={async (type, amount, reason) => {
          await api.recordCashMovement({ type, amount, reason });
          const updated = await api.getActiveShift();
          setActiveShift(updated.activeShift);
        }}
        onCloseShift={async (countedCash) => {
          const res = await api.closeShift({ countedCash });
          setActiveShift(null);
          return res.summary;
        }}
      />

      {/* Loyalty Completed Congratulations Modal */}
      {loyaltyRewardModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-6 shadow-2xl text-center space-y-4">
            <div className="text-xs font-black uppercase tracking-wider text-cafe-grey">
              Loyalty Completed ({loyaltyRewardModal.targetOrders}/{loyaltyRewardModal.targetOrders})
            </div>
            <h3 className="text-xl font-black text-cafe-black">Congratulations!</h3>
            <div className="p-3 rounded-xl border border-cafe-border bg-cafe-bg space-y-1">
              <div className="text-xs font-bold text-cafe-grey">{loyaltyRewardModal.customerName}</div>
              <div className="text-base font-black text-cafe-black">{loyaltyRewardModal.prizeName}</div>
            </div>
            <button
              type="button"
              onClick={() => setLoyaltyRewardModal((prev) => ({ ...prev, isOpen: false }))}
              className="w-full h-10 rounded-full bg-cafe-black text-cafe-bg text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Logout Warning Dialog if Shift is Open */}
      {isLogoutConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle size={20} />
              <h3 className="font-extrabold text-sm">Register Still Open</h3>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              You have an active register shift open under <strong className="text-cafe-black">{activeShift?.cashierName || 'Counter Cashier'}</strong> with{' '}
              <strong className="text-cafe-black">Rs. {Number(activeShift?.expectedCash || 0).toLocaleString()}</strong> expected in the drawer.
            </p>
            <p className="text-[11px] text-zinc-400">
              Do you want to close and reconcile your cash drawer before signing out?
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsLogoutConfirmOpen(false);
                  setIsShiftOpen(true);
                }}
                className="w-full h-10 rounded bg-cafe-black text-white hover:opacity-90 font-bold text-xs cursor-pointer shadow-xs transition-all"
              >
                End Shift & Count Drawer
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsLogoutConfirmOpen(false)}
                  className="flex-1 h-9 rounded border border-cafe-border hover:bg-zinc-100 font-semibold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogoutConfirmOpen(false);
                      onLogout();
                    }}
                    className="flex-1 h-9 rounded border border-red-200 text-red-600 hover:bg-red-50 font-semibold text-xs cursor-pointer"
                  >
                    Logout Anyway
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <AdminPasswordModal
        isOpen={isAdminAuthOpen}
        title="Void Cart"
        onClose={() => setIsAdminAuthOpen(false)}
        onVerify={async (password) => {
          try {
            const res = await api.verifyAdminPassword(password);
            return res.verified;
          } catch {
            return false;
          }
        }}
        onSuccess={() => {
          setCartItems([]);
          setIsAdminAuthOpen(false);
        }}
      />

      {/* Subsecond Instant On-Screen Thermal Slip Modal (<10ms) */}
      <ThermalSlipModal
        isOpen={slipModal.isOpen}
        orderId={slipModal.orderId}
        type={slipModal.type}
        includeKot={slipModal.type === 'RECEIPT'}
        initialText={slipModal.initialText}
        receiptData={slipModal.receiptData}
        onClose={() => setSlipModal({ isOpen: false, type: 'RECEIPT' })}
      />
    </div>
  );
};
