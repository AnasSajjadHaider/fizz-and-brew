import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Search, LogOut, Shield, AlertTriangle, Clock, Wallet, Globe, X, RefreshCw } from 'lucide-react';
import { CategoryHeroCard } from '../components/pos/CategoryHeroCard';
import { ProductCard } from '../components/pos/ProductCard';
import { OrderReceiptPanel, ActiveCouponOption, CartDiscountMode } from '../components/pos/OrderReceiptPanel';
import { PosOrdersModal, PosOrdersTab } from '../components/pos/PosOrdersModal';
import { TenderModal } from '../components/TenderModal';
import { CustomerModal } from '../components/CustomerModal';
import { ShiftModal } from '../components/ShiftModal';
import { CashMovementModal } from '../components/CashMovementModal';
import { AdminPasswordModal } from '../components/AdminPasswordModal';
import { ThermalSlipModal } from '../components/ThermalSlipModal';
import { CartItem } from '../components/CartSidebar';
import { Footer } from '../components/Footer';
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
  modifierGroups?: any[];
}

export interface Category {
  id: string;
  name: string;
  isTaxable?: boolean;
  products: Product[];
}

interface CashierPOSProps {
  userRole?: string;
  onOpenAdmin?: () => void;
  onLogout?: () => void;
}

const readSessionJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const CashierPOS: React.FC<CashierPOSProps> = ({ userRole, onOpenAdmin, onLogout }) => {
  const [categories, setCategories] = useState<Category[]>(() =>
    readSessionJson<Category[]>('fb_cache_menu', [])
  );
  const variantTaxableMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const cat of categories) {
      const catTaxable = cat.isTaxable !== false;
      for (const prod of cat.products || []) {
        for (const v of prod.variants || []) {
          map.set(v.id, catTaxable);
        }
      }
    }
    return map;
  }, [categories]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => {
    const cached = readSessionJson<Category[]>('fb_cache_menu', []);
    return cached[0]?.id || '';
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    readSessionJson<CartItem[]>('fb_active_cart', [])
  );
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY' | 'ONLINE'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState<string>('T-01');
  const [tables, setTables] = useState<Array<{ id: string; name: string; label: string }>>(() =>
    readSessionJson('fb_cache_tables', [])
  );
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [activeShift, setActiveShift] = useState<any>(() =>
    readSessionJson('fb_cache_active_shift', null)
  );
  const shiftTimer = useShiftTimerDetails(activeShift?.startTime);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [activeCoupons, setActiveCoupons] = useState<ActiveCouponOption[]>(() =>
    readSessionJson<ActiveCouponOption[]>('fb_cache_promos', [])
  );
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
  const activeOrdersVersionRef = React.useRef<number | undefined>(undefined);
  const prevPendingOnlineIdsRef = React.useRef<Set<string> | null>(null);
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
  const [isCashMovementOpen, setIsCashMovementOpen] = useState(false);
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [posOrdersModal, setPosOrdersModal] = useState<{ isOpen: boolean; tab: PosOrdersTab }>({
    isOpen: false,
    tab: 'PUNCHED',
  });
  const [punchedOrders, setPunchedOrders] = useState<any[]>([]);
  const [onlineOrders, setOnlineOrders] = useState<any[]>([]);
  const [shiftOrders, setShiftOrders] = useState<any[]>([]);
  const [isWebsitePaused, setIsWebsitePaused] = useState(false);
  const [websitePauseLoading, setWebsitePauseLoading] = useState(false);
  const [onlineAlertBanner, setOnlineAlertBanner] = useState<{ tokenNumber: number; customerName?: string } | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [payingOrder, setPayingOrder] = useState<any | null>(null);
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [editOrderMode, setEditOrderMode] = useState<'ADD' | 'EDIT'>('ADD');
  const [slipModal, setSlipModal] = useState<{
    isOpen: boolean;
    orderId?: string;
    type: 'RECEIPT' | 'KOT';
    initialText?: string;
    receiptData?: any;
  }>({ isOpen: false, type: 'RECEIPT' });

  const isAnyModalOpen =
    isTenderOpen ||
    isCustomerOpen ||
    isShiftOpen ||
    isCashMovementOpen ||
    isAdminAuthOpen ||
    isLogoutConfirmOpen ||
    posOrdersModal.isOpen ||
    slipModal.isOpen ||
    loyaltyRewardModal.isOpen;

  const playOnlineOrderChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      // Master compressor + boosted gain so the bell hits full 0dBFS loudness
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, ctx.currentTime);
      compressor.knee.setValueAtTime(6, ctx.currentTime);
      compressor.ratio.setValueAtTime(12, ctx.currentTime);
      compressor.attack.setValueAtTime(0.001, ctx.currentTime);
      compressor.release.setValueAtTime(0.12, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(1.8, ctx.currentTime);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      const strikeBell = (startTime: number, decayScale = 1.0) => {
        // Metallic kitchen/counter bell harmonics (bright, full-volume, non-ringtone)
        const partials: Array<{ freq: number; type: OscillatorType; amp: number; decay: number }> = [
          { freq: 1046.5, type: 'triangle', amp: 1.2, decay: 0.90 * decayScale }, // C6 fundamental
          { freq: 2093.0, type: 'sine', amp: 0.95, decay: 0.75 * decayScale },    // C7 octave
          { freq: 2637.0, type: 'sine', amp: 0.80, decay: 0.60 * decayScale },    // E7 shimmer
          { freq: 3136.0, type: 'sine', amp: 0.65, decay: 0.45 * decayScale },    // G7 bright ping
        ];

        partials.forEach(({ freq, type, amp, decay }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, startTime);
          gain.gain.setValueAtTime(0.001, startTime);
          gain.gain.exponentialRampToValueAtTime(amp, startTime + 0.005);
          gain.gain.exponentialRampToValueAtTime(0.0008, startTime + decay);
          osc.connect(gain);
          gain.connect(compressor);
          osc.start(startTime);
          osc.stop(startTime + decay + 0.02);
        });
      };

      // Pattern: pingping ... pingping ... pingpinggggggg
      const now = ctx.currentTime;
      strikeBell(now, 0.7);
      strikeBell(now + 0.16, 0.7);
      strikeBell(now + 0.70, 0.7);
      strikeBell(now + 0.86, 0.7);
      strikeBell(now + 1.40, 0.7);
      strikeBell(now + 1.56, 2.0);

      setTimeout(() => {
        ctx.close().catch(() => { });
      }, 3800);
    } catch {
      // ignore audio autoplay restrictions
    }
  }, []);

  const applyActiveOrdersPayload = useCallback((orders: any[]) => {
    setPunchedOrders(orders.filter((o: any) => o.status === 'PUNCHED' && o.orderType !== 'ONLINE'));
    const nextOnline = orders.filter((o: any) => o.orderType === 'ONLINE');
    setOnlineOrders(nextOnline);

    const pendingDrafts = nextOnline.filter((o: any) => o.status === 'DRAFT');
    const nextPendingIds = new Set(pendingDrafts.map((o: any) => String(o.id)));
    if (prevPendingOnlineIdsRef.current !== null) {
      const newlyArrived = pendingDrafts.find((o: any) => !prevPendingOnlineIdsRef.current!.has(String(o.id)));
      if (newlyArrived) {
        playOnlineOrderChime();
        setOnlineAlertBanner({
          tokenNumber: newlyArrived.dailyTokenNumber,
          customerName: newlyArrived.customerName || undefined,
        });
      }
    }
    prevPendingOnlineIdsRef.current = nextPendingIds;
  }, [playOnlineOrderChime]);

  // Load Menu, Shift, Tables, Promotions, and Tax Config in parallel (SWR)
  const loadInitialData = async () => {
    const [menuRes, shiftRes, tableRes, promoRes, taxRes, activeOrdersRes, shiftOrdersRes, publicCfgRes] = await Promise.allSettled([
      api.getMenu(),
      api.getActiveShift(),
      api.getTables(),
      api.getActivePromotions(),
      api.getTaxConfig(),
      api.getActiveOrders(),
      api.getShiftOrders(),
      api.getPublicConfig(),
    ]);

    if (menuRes.status === 'fulfilled' && menuRes.value.categories?.length > 0) {
      setCategories(menuRes.value.categories);
      setSelectedCategoryId((prev) => prev || menuRes.value.categories[0].id);
      try {
        sessionStorage.setItem('fb_cache_menu', JSON.stringify(menuRes.value.categories));
      } catch { }
    }

    if (shiftRes.status === 'fulfilled') {
      setActiveShift(shiftRes.value.activeShift);
      try {
        sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(shiftRes.value.activeShift));
      } catch { }
      if (!shiftRes.value.activeShift || shiftRes.value.activeShift.isStale) {
        setIsShiftOpen(true); // Prompt to open or reconcile stale shift
      }
    }

    if (tableRes.status === 'fulfilled' && tableRes.value.tables?.length > 0) {
      setTables(tableRes.value.tables);
      try {
        sessionStorage.setItem('fb_cache_tables', JSON.stringify(tableRes.value.tables));
      } catch { }
      if (!tableNumber) {
        setTableNumber(tableRes.value.tables[0].name);
      }
    }

    if (activeOrdersRes.status === 'fulfilled' && !activeOrdersRes.value.unchanged) {
      activeOrdersVersionRef.current = activeOrdersRes.value.version;
      applyActiveOrdersPayload(activeOrdersRes.value.orders || []);
    }

    if (publicCfgRes.status === 'fulfilled') {
      setIsWebsitePaused(Boolean(publicCfgRes.value.isPaused));
    }

    if (shiftOrdersRes.status === 'fulfilled') {
      setShiftOrders(shiftOrdersRes.value.orders || []);
    }

    if (promoRes.status === 'fulfilled') {
      const promos = promoRes.value.promotions || [];
      setActiveCoupons(promos);
      try {
        sessionStorage.setItem('fb_cache_promos', JSON.stringify(promos));
      } catch { }
    }

    if (taxRes.status === 'fulfilled' && taxRes.value.config) {
      setTaxConfig(taxRes.value.config);
      try {
        sessionStorage.setItem('fb_cache_tax', JSON.stringify(taxRes.value.config));
      } catch { }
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
    // Preload top customers only if not already cached in this browser session
    if (!sessionStorage.getItem('fb_cache_customers')) {
      api
        .searchCustomers('')
        .then((res) => {
          setLoyaltyTarget(res.targetOrders || 5);
          sessionStorage.setItem('fb_cache_customers', JSON.stringify(res.customers || []));
        })
        .catch(() => { });
    }

    const syncOrders = () => {
      if (document.visibilityState === 'hidden') return;
      api
        .getActiveOrders(activeOrdersVersionRef.current)
        .then((res) => {
          if (!res.unchanged) {
            activeOrdersVersionRef.current = res.version;
            applyActiveOrdersPayload(res.orders || []);
          }
        })
        .catch(() => { });
    };

    // Zero-DB-load versioned sync for incoming Waiter KOT orders every 5 min (paused when tab hidden)
    const syncInterval = setInterval(syncOrders, 300000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncOrders();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(syncInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Instant local cache match + fast sub-second DB customer search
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

    const qLower = q.toLowerCase();
    const exactPhone = customerPhone.replace(/[\s-]+/g, '').trim();
    const filterMatches = (list: Array<{ id: string; name: string | null; phone: string | null; loyaltyPoints: number }>) =>
      list
        .filter((c) => {
          const matchesQuery =
            (c.name || '').toLowerCase().includes(qLower) ||
            (c.phone || '').toLowerCase().includes(qLower);
          const isExactAlreadySelected =
            exactPhone && c.phone === exactPhone && customerName.trim() === (c.name || '');
          return matchesQuery && !isExactAlreadySelected;
        })
        .slice(0, 6);

    try {
      const cached = sessionStorage.getItem('fb_cache_customers');
      if (cached) {
        const localHits = filterMatches(JSON.parse(cached));
        if (localHits.length > 0) setCustomerSuggestions(localHits);
      }
    } catch {
      // ignore cache parse error
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchCustomers(q);
        if (cancelled) return;
        setLoyaltyTarget(res.targetOrders || 5);
        const matches = (res.customers || []).filter(
          (c) => !(exactPhone && c.phone === exactPhone && customerName.trim() === (c.name || ''))
        );
        setCustomerSuggestions(matches.slice(0, 6));
      } catch {
        if (!cancelled) setCustomerSuggestions([]);
      }
    }, 100);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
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
    }, 150);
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

  const enrichedCartItems = useMemo(
    () =>
      cartItems.map((item) => {
        const isTaxable =
          item.isTaxable !== undefined
            ? item.isTaxable
            : variantTaxableMap.get(item.productVariantId) ?? true;
        return item.isTaxable === isTaxable ? item : { ...item, isTaxable };
      }),
    [cartItems, variantTaxableMap]
  );

  const netTotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const { cartTaxableNet, hasNonTaxableItems } = useMemo(() => {
    let taxableSub = 0;
    let hasNonTaxable = false;
    for (const item of enrichedCartItems) {
      if (item.isTaxable === false) {
        hasNonTaxable = true;
      } else {
        taxableSub += Number(item.subtotal) || 0;
      }
    }
    taxableSub = Math.round(taxableSub * 100) / 100;
    let taxableNet = 0;
    if (taxableSub > 0 && subtotal > 0) {
      if (!hasNonTaxable || taxableSub >= subtotal) {
        taxableNet = netTotal;
      } else {
        const propDisc = Math.round(discount * (taxableSub / subtotal) * 100) / 100;
        taxableNet = Math.round(Math.max(0, taxableSub - propDisc) * 100) / 100;
      }
    }
    return { cartTaxableNet: taxableNet, hasNonTaxableItems: hasNonTaxable };
  }, [enrichedCartItems, subtotal, discount, netTotal]);

  const cartTaxRate = taxConfig.isEnabled && cartTaxableNet > 0 ? taxConfig.cashRate : 0;
  const cartTaxAmount = Math.round(((cartTaxableNet * cartTaxRate) / 100) * 100) / 100;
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
            basePrice: Number(variant.price),
            subtotal: Number(variant.price),
            isTaxable: variantTaxableMap.get(variant.id) ?? true,
            modifiers: [],
            modifierGroups: (product.modifierGroups || [])
              .map((pmg: any) => pmg.modifierGroup)
              .filter(Boolean)
              .map((mg: any) => ({
                id: mg.id,
                name: mg.name,
                modifiers: (mg.modifiers || []).map((m: any) => ({
                  id: m.id,
                  name: m.name,
                  extraPrice: Number(m.extraPrice),
                })),
              })),
            imageUrl: product.imageUrl,
          },
        ];
      }
    });
  }, [variantTaxableMap]);

  const handleToggleCartModifier = useCallback(
    (index: number, modifier: { id: string; name: string; extraPrice: number }) => {
      setCartItems((prev) => {
        const copy = [...prev];
        const item = copy[index];
        if (!item) return prev;
        const exists = item.modifiers.some((m) => m.id === modifier.id);
        const nextModifiers = exists
          ? item.modifiers.filter((m) => m.id !== modifier.id)
          : [...item.modifiers, modifier];
        const prevModifiersTotal = item.modifiers.reduce((s, m) => s + Number(m.extraPrice), 0);
        const base = item.basePrice ?? item.unitPrice - prevModifiersTotal;
        const nextModifiersTotal = nextModifiers.reduce((s, m) => s + Number(m.extraPrice), 0);
        const nextUnitPrice = base + nextModifiersTotal;
        copy[index] = {
          ...item,
          basePrice: base,
          modifiers: nextModifiers,
          unitPrice: nextUnitPrice,
          subtotal: item.quantity * nextUnitPrice,
        };
        return copy;
      });
    },
    []
  );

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

  const requireActiveShift = () => {
    if (!activeShift) {
      setIsShiftOpen(true);
      return false;
    }
    return true;
  };

  const openShiftModal = () => {
    setIsShiftOpen(true);
    api
      .getActiveShift()
      .then((res) => {
        setActiveShift(res.activeShift);
        try {
          sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(res.activeShift));
        } catch { }
      })
      .catch(() => { });
  };

  const applyOptimisticPaidToShift = (
    paidOrder: any,
    cashPaid: number,
    totalPaid: number,
    incrementToken: boolean
  ) => {
    setActiveShift((prev: any) => {
      if (!prev) return prev;
      const nextToken = incrementToken
        ? (paidOrder?.dailyTokenNumber || prev.nextTokenNumber || 1) + 1
        : prev.nextTokenNumber;
      const next = {
        ...prev,
        nextTokenNumber: nextToken,
        ordersCount: Number(prev.ordersCount || 0) + 1,
        cashSales: Math.round((Number(prev.cashSales || 0) + cashPaid) * 100) / 100,
        totalSales: Math.round((Number(prev.totalSales || 0) + totalPaid) * 100) / 100,
        expectedCash: Math.round((Number(prev.expectedCash || 0) + cashPaid) * 100) / 100,
      };
      try {
        sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(next));
      } catch { }
      return next;
    });
  };

  // Punch KOT (Kitchen / Barista ticket) - Instant Subsecond Popup
  const isPunchingKotRef = useRef(false);
  const handlePunchKOT = async () => {
    if (isPunchingKotRef.current || cartItems.length === 0 || !requireActiveShift()) return;
    isPunchingKotRef.current = true;
    const currentCart = [...cartItems];
    const currentOrderType = orderType;
    const currentTableNumber = orderType === 'DINE_IN' ? tableNumber : undefined;
    const currentCustomerName = customerName || undefined;
    const currentCustomerPhone = customerPhone || undefined;
    const currentSubtotal = subtotal;
    const currentDiscount = discount;
    const currentGrandTotal = grandTotal;
    const currentDiscountMode = discountMode;
    const currentCouponId = selectedCouponId;
    const currentManualDiscount = manualDiscountValue;
    const discountPayload = buildOrderDiscountPayload();

    const savedWidth: PaperWidth = 80;
    const mappedItems = currentCart.map((i) => ({
      name: i.productName,
      variantName: i.variantName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: i.subtotal,
      isTaxable: i.isTaxable !== undefined ? i.isTaxable : (variantTaxableMap.get(i.productVariantId) ?? true),
      modifiers: i.modifiers.map((m) => m.name),
      notes: i.notes,
    }));

    const targetEditOrder = editingOrder;
    const targetEditMode = editOrderMode;
    const optimisticToken = targetEditOrder
      ? targetEditOrder.dailyTokenNumber
      : activeShift?.nextTokenNumber || 1;
    const optimisticKotData = {
      dailyTokenNumber: optimisticToken,
      orderType: currentOrderType,
      tableNumber: currentTableNumber,
      cashierName: activeShift?.cashierName || 'Cashier',
      isEdited: Boolean(targetEditOrder && targetEditMode === 'EDIT') || Boolean(targetEditOrder?.isEdited),
      items: mappedItems,
      subtotal: currentSubtotal,
      discountAmount: currentDiscount,
      grandTotal: currentGrandTotal,
    };

    // Open KOT Slip Modal IMMEDIATELY (< 10ms)
    setSlipModal({
      isOpen: true,
      type: 'KOT',
      initialText: formatKotText(optimisticKotData, savedWidth),
      receiptData: optimisticKotData,
    });

    // Clear active cart immediately for next order
    setCartItems([]);
    setEditingOrder(null);
    setEditOrderMode('ADD');
    clearDiscountState();
    setCustomerPhone('');
    setCustomerName('');
    setLoyaltyInfo(null);
    sessionStorage.removeItem('fb_active_cart');

    // 0ms Optimistic UI update when appending or editing an existing order
    if (targetEditOrder) {
      const optimisticItems = currentCart.map((i, idx) => ({
        id: i.existingOrderItemId || `opt-${Date.now()}-${idx}`,
        quantity: i.quantity,
        subtotal: i.subtotal,
        isEdited: targetEditMode === 'EDIT' ? true : false,
        productVariant: {
          name: i.variantName,
          product: { name: i.productName },
        },
      }));
      const patchOrder = (o: any) =>
        o.id === targetEditOrder.id
          ? targetEditMode === 'EDIT'
            ? {
              ...o,
              isReady: false,
              isEdited: true,
              subtotal: currentSubtotal,
              grandTotal: currentSubtotal,
              items: optimisticItems,
            }
            : {
              ...o,
              isReady: false,
              subtotal: Number(o.subtotal || 0) + currentSubtotal,
              grandTotal: Number(o.grandTotal || 0) + currentSubtotal,
              items: [...(o.items || []), ...optimisticItems],
            }
          : o;
      setPunchedOrders((prev) => prev.map(patchOrder));
      setShiftOrders((prev) => prev.map(patchOrder));
    }

    try {
      const itemsPayload = currentCart.map((i) => ({
        ...(targetEditMode === 'EDIT' && i.existingOrderItemId ? { id: i.existingOrderItemId } : {}),
        productVariantId: i.productVariantId,
        quantity: i.quantity,
        modifierIds: i.modifiers.map((m) => m.id),
        ...(i.notes ? { notes: i.notes } : {}),
      }));

      const res = targetEditOrder
        ? targetEditMode === 'EDIT'
          ? await api.editOrderItems(targetEditOrder.id, itemsPayload)
          : await api.addOrderItems(targetEditOrder.id, itemsPayload)
        : await api.createOrder({
          orderType: currentOrderType,
          tableNumber: currentTableNumber,
          customerName: currentCustomerName,
          customerPhone: currentCustomerPhone,
          ...discountPayload,
          items: itemsPayload,
        });

      const finalKotData = {
        ...optimisticKotData,
        dailyTokenNumber: res.order.dailyTokenNumber || optimisticToken,
      };

      setSlipModal((prev) =>
        prev.isOpen && prev.type === 'KOT'
          ? {
            ...prev,
            orderId: res.order.id,
            initialText: formatKotText(finalKotData, savedWidth),
            receiptData: finalKotData,
          }
          : prev
      );

      const finalToken = res.order.dailyTokenNumber || optimisticToken;
      if (!targetEditOrder) {
        setActiveShift((prev: any) =>
          prev ? { ...prev, nextTokenNumber: finalToken + 1 } : prev
        );
      }
      setPunchedOrders((prev) => [res.order, ...prev.filter((o) => o.id !== res.order.id)]);
      setShiftOrders((prev) => [res.order, ...prev.filter((o) => o.id !== res.order.id)]);
    } catch (err: any) {
      setSlipModal({ isOpen: false, type: 'KOT' });
      // Restore cart & customer info so API/DB errors never wipe the cashier's order
      setCartItems(currentCart);
      setEditingOrder(targetEditOrder);
      setEditOrderMode(targetEditMode);
      setCustomerName(currentCustomerName || '');
      setCustomerPhone(currentCustomerPhone || '');
      setDiscountMode(currentDiscountMode);
      setSelectedCouponId(currentCouponId);
      setManualDiscountValue(currentManualDiscount);
      try {
        sessionStorage.setItem('fb_active_cart', JSON.stringify(currentCart));
      } catch { }
      if (targetEditOrder) {
        refreshPosOrders();
      }
      console.error('KOT punch error:', err);
      alert('KOT Punch Error: ' + (err.message || 'Failed to punch order.'));
    } finally {
      isPunchingKotRef.current = false;
    }
  };

  const refreshPosOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const [activeRes, shiftRes] = await Promise.allSettled([
        api.getActiveOrders(),
        api.getShiftOrders(),
      ]);
      if (activeRes.status === 'fulfilled' && !activeRes.value.unchanged) {
        activeOrdersVersionRef.current = activeRes.value.version;
        applyActiveOrdersPayload(activeRes.value.orders || []);
      }
      if (shiftRes.status === 'fulfilled') {
        setShiftOrders(shiftRes.value.orders || []);
      } else {
        setOrdersError(shiftRes.reason?.message || 'Failed to load shift orders');
      }
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const handleToggleWebsitePause = async () => {
    setWebsitePauseLoading(true);
    try {
      const res = await api.toggleWebsitePause(!isWebsitePaused);
      setIsWebsitePaused(Boolean(res.config?.isPaused));
    } catch (err: any) {
      alert(err.message || 'Failed to update online ordering status');
    } finally {
      setWebsitePauseLoading(false);
    }
  };

  const handleAcceptOnlineOrder = async (order: any) => {
    try {
      await api.punchOrder(order.id);
      await refreshPosOrders();
    } catch (err: any) {
      alert(err.message || 'Failed to accept online order');
    }
  };

  const handleRejectOnlineOrder = async (order: any, reason: string) => {
    await api.cancelOrder(order.id, { reason });
    await refreshPosOrders();
  };

  const handleDispatchOnlineOrder = async (order: any) => {
    try {
      await api.dispatchOrder(order.id);
      await refreshPosOrders();
    } catch (err: any) {
      alert(err.message || 'Failed to mark order out for delivery');
    }
  };

  const pendingOnlineCount = onlineOrders.filter((o) => o.status === 'DRAFT').length;

  const openPosOrdersModal = (tab: PosOrdersTab) => {
    setPosOrdersModal({ isOpen: true, tab });
    if (tab === 'ONLINE') {
      setOnlineAlertBanner(null);
    }
    refreshPosOrders();
  };

  const handleViewOrderSlip = (order: any, slipType: 'KOT' | 'RECEIPT') => {
    const mappedItems = (order.items || []).map((i: any) => ({
      name: i.productVariant?.product?.name || 'Item',
      variantName: i.productVariant?.name || 'Regular',
      quantity: Number(i.quantity || 1),
      unitPrice: Number(i.unitPrice || 0),
      subtotal: Number(i.subtotal || 0),
      isTaxable:
        i.productVariant?.product?.category?.isTaxable !== undefined
          ? i.productVariant.product.category.isTaxable
          : (variantTaxableMap.get(i.productVariantId) ?? true),
      modifiers: (i.modifiers || []).map((m: any) => m.modifier?.name || m.name).filter(Boolean),
    }));

    const computeOrderTaxableNet = (orderObj: any): number => {
      const sub = Number(orderObj?.subtotal || 0);
      const disc = Number(orderObj?.discountAmount || 0);
      const net = Math.max(0, Math.round((sub - disc) * 100) / 100);
      const orderItems = orderObj?.items || [];
      if (orderItems.length === 0 || sub <= 0) return net;
      let taxableSub = 0;
      let hasNonTaxable = false;
      for (const i of orderItems) {
        const isTax = i.productVariant?.product?.category?.isTaxable !== false &&
          (variantTaxableMap.get(i.productVariantId) ?? true);
        if (!isTax) hasNonTaxable = true;
        else taxableSub += Number(i.subtotal || 0);
      }
      if (!hasNonTaxable) return net;
      if (taxableSub <= 0) return 0;
      const propDisc = Math.round(disc * (taxableSub / sub) * 100) / 100;
      return Math.round(Math.max(0, taxableSub - propDisc) * 100) / 100;
    };

    const netTotal = Math.max(
      0,
      Math.round((Number(order.subtotal || 0) - Number(order.discountAmount || 0)) * 100) / 100
    );
    const taxableNet = computeOrderTaxableNet(order);
    const deliveryFee = Number(order.deliveryFee || 0);
    const isUnpaid = order.status !== 'PAID';
    const taxEnabled = Boolean(taxConfig?.isEnabled);
    const cashTaxRate = taxEnabled && taxableNet > 0 ? Number(taxConfig?.cashRate || 0) : 0;
    const cardTaxRate = taxEnabled && taxableNet > 0 ? Number(taxConfig?.cardRate || 0) : 0;
    const cashTaxAmount = Math.round(taxableNet * (cashTaxRate / 100) * 100) / 100;
    const cardTaxAmount = Math.round(taxableNet * (cardTaxRate / 100) * 100) / 100;

    const slipInput = {
      invoiceNumber: order.invoiceNumber,
      dailyTokenNumber: order.dailyTokenNumber,
      orderType: order.orderType,
      tableNumber: order.tableNumber,
      cashierName: activeShift?.cashierName || 'Cashier',
      items: mappedItems,
      subtotal: Number(order.subtotal || 0),
      discountAmount: Number(order.discountAmount || 0),
      taxableSubtotal: taxableNet < netTotal ? taxableNet : undefined,
      deliveryFee,
      taxRate: Number(order.taxRate || 0),
      taxAmount: Number(order.taxAmount || 0),
      grandTotal: Number(order.grandTotal || 0),
      paymentMethod: order.paymentMethod,
      amountPaidCash: Number(order.amountPaidCash || 0),
      amountPaidCard: Number(order.amountPaidCard || 0),
      cashTendered: Number(order.cashTendered || 0),
      changeDue: Number(order.changeDue || 0),
      ...(isUnpaid
        ? {
          isUnpaid: true,
          cashTaxRate,
          cashTaxAmount,
          cashTotal: Math.round((netTotal + cashTaxAmount + deliveryFee) * 100) / 100,
          cardTaxRate,
          cardTaxAmount,
          cardTotal: Math.round((netTotal + cardTaxAmount + deliveryFee) * 100) / 100,
        }
        : {}),
    };

    const text =
      slipType === 'KOT'
        ? formatKotText(slipInput, 80)
        : formatReceiptText(slipInput, 80);

    setSlipModal({
      isOpen: true,
      orderId: order.id,
      type: slipType,
      initialText: text,
      receiptData: slipInput,
    });
  };

  // Complete Payment & Instant Subsecond Receipt
  const handleCompletePayment = async (
    paymentMethod: 'CASH' | 'CARD' | 'SPLIT',
    cashAmount: number,
    cardAmount: number,
    tendered: number
  ) => {
    if (!requireActiveShift()) {
      setIsTenderOpen(false);
      setPayingOrder(null);
      return;
    }

    // Paying an existing PUNCHED order from the Punched Orders modal
    if (payingOrder) {
      const targetOrder = payingOrder;
      const changeDue = tendered > cashAmount ? tendered - cashAmount : 0;
      const netVal = Math.max(
        0,
        Math.round((Number(targetOrder.subtotal || 0) - Number(targetOrder.discountAmount || 0)) * 100) / 100
      );
      const targetSub = Number(targetOrder.subtotal || 0);
      const targetDisc = Number(targetOrder.discountAmount || 0);
      const targetTaxableSub = (targetOrder.items || []).reduce((sum: number, i: any) => {
        const isTax = i.productVariant?.product?.category?.isTaxable !== false &&
          (variantTaxableMap.get(i.productVariantId) ?? true);
        return isTax ? sum + Number(i.subtotal || 0) : sum;
      }, 0);
      const targetTaxableNet =
        targetSub > 0 && targetTaxableSub > 0
          ? Math.round(Math.max(0, targetTaxableSub - Math.round(targetDisc * (targetTaxableSub / targetSub) * 100) / 100) * 100) / 100
          : 0;
      const deliveryFee = Number(targetOrder.deliveryFee || 0);
      const appliedTaxRate =
        !taxConfig.isEnabled || targetTaxableNet <= 0
          ? 0
          : paymentMethod === 'CARD'
            ? taxConfig.cardRate
            : paymentMethod === 'SPLIT' && cardAmount > cashAmount
              ? taxConfig.cardRate
              : taxConfig.cashRate;
      const appliedTaxAmount = Math.round(((targetTaxableNet * appliedTaxRate) / 100) * 100) / 100;
      const finalGrandTotal = Math.round((netVal + appliedTaxAmount + deliveryFee) * 100) / 100;

      setIsTenderOpen(false);
      setPayingOrder(null);

      const mappedItems = (targetOrder.items || []).map((i: any) => ({
        name: i.productVariant?.product?.name || 'Item',
        variantName: i.productVariant?.name || 'Regular',
        quantity: Number(i.quantity || 1),
        unitPrice: Number(i.unitPrice || 0),
        subtotal: Number(i.subtotal || 0),
        isTaxable:
          i.productVariant?.product?.category?.isTaxable !== undefined
            ? i.productVariant.product.category.isTaxable
            : (variantTaxableMap.get(i.productVariantId) ?? true),
        modifiers: (i.modifiers || []).map((m: any) => m.modifier?.name || m.name).filter(Boolean),
      }));

      const optimisticReceipt = {
        invoiceNumber: targetOrder.invoiceNumber,
        dailyTokenNumber: targetOrder.dailyTokenNumber,
        orderType: targetOrder.orderType,
        tableNumber: targetOrder.tableNumber,
        cashierName: activeShift?.cashierName || 'Cashier',
        items: mappedItems,
        subtotal: Number(targetOrder.subtotal || 0),
        discountAmount: Number(targetOrder.discountAmount || 0),
        taxableSubtotal: targetTaxableNet < netVal ? targetTaxableNet : undefined,
        deliveryFee,
        taxRate: appliedTaxRate,
        taxAmount: appliedTaxAmount,
        grandTotal: finalGrandTotal,
        paymentMethod,
        amountPaidCash: cashAmount,
        amountPaidCard: cardAmount,
        cashTendered: tendered,
        changeDue,
      };

      setSlipModal({
        isOpen: true,
        orderId: targetOrder.id,
        type: 'RECEIPT',
        initialText: formatReceiptText(optimisticReceipt, 80),
        receiptData: optimisticReceipt,
      });

      try {
        const paidRes = await api.collectPayment(targetOrder.id, {
          paymentMethod,
          amountPaidCash: cashAmount,
          amountPaidCard: cardAmount,
          amountPaidDigital: 0,
          cashTendered: tendered,
        });
        const confirmedReceipt = {
          ...optimisticReceipt,
          invoiceNumber: paidRes.order.invoiceNumber,
          dailyTokenNumber: paidRes.order.dailyTokenNumber,
          subtotal: Number(paidRes.order.subtotal ?? optimisticReceipt.subtotal),
          discountAmount: Number(paidRes.order.discountAmount ?? optimisticReceipt.discountAmount),
          deliveryFee: Number(paidRes.order.deliveryFee ?? deliveryFee),
          taxRate: Number(paidRes.order.taxRate || 0),
          taxAmount: Number(paidRes.order.taxAmount || 0),
          grandTotal: Number(paidRes.order.grandTotal || finalGrandTotal),
          amountPaidCash: Number(paidRes.order.amountPaidCash ?? cashAmount),
          amountPaidCard: Number(paidRes.order.amountPaidCard ?? cardAmount),
          changeDue: Number(paidRes.order.changeDue || 0),
        };
        setSlipModal((prev) =>
          prev.isOpen && prev.orderId === targetOrder.id
            ? {
              ...prev,
              initialText: formatReceiptText(confirmedReceipt, 80),
              receiptData: confirmedReceipt,
            }
            : prev
        );
        setPunchedOrders((prev) => prev.filter((o) => o.id !== targetOrder.id));
        setOnlineOrders((prev) => prev.filter((o) => o.id !== targetOrder.id));
        const settledOrder = { ...targetOrder, ...paidRes.order, status: 'PAID' };
        setShiftOrders((prev) => [settledOrder, ...prev.filter((o) => o.id !== targetOrder.id)]);
        const paidCash = Number(paidRes.order.amountPaidCash ?? cashAmount);
        const paidTotal = Number(paidRes.order.grandTotal ?? finalGrandTotal);
        applyOptimisticPaidToShift(paidRes.order, paidCash, paidTotal, false);
      } catch (err: any) {
        setSlipModal({ isOpen: false, type: 'RECEIPT' });
        alert('Order Error: ' + (err.message || 'Failed to collect payment.'));
      }
      return;
    }

    const changeDue = tendered > cashAmount ? tendered - cashAmount : 0;
    const currentCart = [...cartItems];
    if (currentCart.length === 0) return;

    const currentSubtotal = subtotal;
    const currentDiscount = discount;
    const currentNetTotal = Math.max(0, Math.round((currentSubtotal - currentDiscount) * 100) / 100);
    const appliedTaxRate = !taxConfig.isEnabled || cartTaxableNet <= 0
      ? 0
      : paymentMethod === 'CARD'
        ? taxConfig.cardRate
        : paymentMethod === 'SPLIT' && cardAmount > cashAmount
          ? taxConfig.cardRate
          : taxConfig.cashRate;
    const appliedTaxAmount = Math.round(((cartTaxableNet * appliedTaxRate) / 100) * 100) / 100;
    const currentGrandTotal = Math.round((currentNetTotal + appliedTaxAmount) * 100) / 100;
    const currentOrderType = orderType;
    const currentTableNumber = orderType === 'DINE_IN' ? tableNumber : undefined;
    const currentCustomerName = customerName || undefined;
    const currentCustomerPhone = customerPhone || undefined;
    const currentDiscountMode = discountMode;
    const currentCouponId = selectedCouponId;
    const currentManualDiscount = manualDiscountValue;
    const currentLoyalty = loyaltyInfo;
    const discountPayload = buildOrderDiscountPayload();

    const savedWidth: PaperWidth = 80;

    const mappedItems = currentCart.map((i) => ({
      name: i.productName,
      variantName: i.variantName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: i.subtotal,
      isTaxable: i.isTaxable !== undefined ? i.isTaxable : (variantTaxableMap.get(i.productVariantId) ?? true),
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
      loyaltyPoints: currentLoyalty
        ? currentLoyalty.isRewardOrder
          ? currentLoyalty.targetOrders
          : currentLoyalty.loyaltyPoints + 1
        : undefined,
      loyaltyTarget: currentLoyalty ? currentLoyalty.targetOrders : undefined,
      loyaltyRewardCompleted: currentLoyalty ? currentLoyalty.isRewardOrder : undefined,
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
      const paidRes = await api.createOrder({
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
        payment: {
          paymentMethod,
          amountPaidCash: cashAmount,
          amountPaidCard: cardAmount,
          amountPaidDigital: 0,
          cashTendered: tendered,
        },
      });

      // Immediately patch cached inventory in sessionStorage so Admin -> Inventory reflects deductions in < 1ms
      if (paidRes.deductions && Object.keys(paidRes.deductions).length > 0) {
        try {
          const cachedRaw = sessionStorage.getItem('fb_cache_inventory');
          if (cachedRaw) {
            const cachedList = JSON.parse(cachedRaw);
            if (Array.isArray(cachedList)) {
              const patched = cachedList.map((ing: any) => {
                const deducted = Number(paidRes.deductions?.[ing.id] || 0);
                if (!deducted) return ing;
                const nextStock = Math.round((Number(ing.currentStock || 0) - deducted) * 10000) / 10000;
                return {
                  ...ing,
                  currentStock: nextStock,
                  isLowStock: nextStock <= Number(ing.lowStockThreshold || 0),
                  isNegative: nextStock < 0,
                };
              });
              sessionStorage.setItem('fb_cache_inventory', JSON.stringify(patched));
            }
          }
        } catch { }
      }

      const finalReceiptInput = {
        ...optimisticReceiptInput,
        invoiceNumber: paidRes.order.invoiceNumber,
        dailyTokenNumber: paidRes.order.dailyTokenNumber,
        subtotal: Number(paidRes.order.subtotal ?? optimisticReceiptInput.subtotal),
        discountAmount: Number(paidRes.order.discountAmount ?? optimisticReceiptInput.discountAmount),
        taxRate: Number(paidRes.order.taxRate ?? optimisticReceiptInput.taxRate),
        taxAmount: Number(paidRes.order.taxAmount ?? optimisticReceiptInput.taxAmount),
        grandTotal: Number(paidRes.order.grandTotal ?? optimisticReceiptInput.grandTotal),
        amountPaidCash: Number(paidRes.order.amountPaidCash ?? optimisticReceiptInput.amountPaidCash),
        amountPaidCard: Number(paidRes.order.amountPaidCard ?? optimisticReceiptInput.amountPaidCard),
        changeDue: Number(paidRes.order.changeDue ?? optimisticReceiptInput.changeDue),
        loyaltyPoints: paidRes.loyalty ? paidRes.loyalty.loyaltyPoints : optimisticReceiptInput.loyaltyPoints,
        loyaltyTarget: paidRes.loyalty ? paidRes.loyalty.targetOrders : optimisticReceiptInput.loyaltyTarget,
        loyaltyRewardCompleted: paidRes.loyalty
          ? paidRes.loyalty.completed
          : optimisticReceiptInput.loyaltyRewardCompleted,
      };

      setSlipModal((prev) =>
        prev.isOpen
          ? {
            ...prev,
            orderId: paidRes.order.id,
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

      const paidCash = Number(paidRes.order.amountPaidCash ?? cashAmount);
      const paidTotal = Number(paidRes.order.grandTotal ?? currentGrandTotal);
      applyOptimisticPaidToShift(paidRes.order, paidCash, paidTotal, true);
      setShiftOrders((prev) => [paidRes.order, ...prev.filter((o) => o.id !== paidRes.order.id)]);
    } catch (err: any) {
      setSlipModal({ isOpen: false, type: 'RECEIPT' });
      // Restore cart & customer info so payment/DB failures never lose the order
      setCartItems(currentCart);
      setCustomerName(currentCustomerName || '');
      setCustomerPhone(currentCustomerPhone || '');
      setDiscountMode(currentDiscountMode);
      setSelectedCouponId(currentCouponId);
      setManualDiscountValue(currentManualDiscount);
      try {
        sessionStorage.setItem('fb_active_cart', JSON.stringify(currentCart));
      } catch { }
      console.error('Payment collection error:', err);
      alert('Order Error: ' + (err.message || 'Please check if shift register is open before placing orders.'));
    }
  };

  // Keyboard navigation shortcuts
  useKeyboardNav(
    {
      onPay: () => {
        if (cartItems.length > 0 && requireActiveShift()) setIsTenderOpen(true);
      },
      onPunchKOT: () => {
        if (cartItems.length > 0) handlePunchKOT();
      },
      onCustomer: () => setIsCustomerOpen(true),
      onShift: openShiftModal,
      onEscape: () => {
        setIsTenderOpen(false);
        setIsCustomerOpen(false);
        setIsShiftOpen(false);
        setIsCashMovementOpen(false);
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
    <div className="h-[100dvh] w-full bg-cafe-bg p-3 sm:p-4 pb-0 sm:pb-0 flex flex-col gap-3 overflow-hidden font-sans select-none relative">
      {/* 1. FULL-WIDTH TOP HEADER BAR */}
      <header className="h-14 flex items-center justify-between shrink-0 px-1 relative z-10">
        {/* Brand Identity & Live Date */}
        <div className="flex items-center gap-3.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Fizz & Brew Logo"
              className="w-10 h-10 rounded-xl object-contain bg-cafe-surface border border-cafe-border shadow-2xs shrink-0"
            />
            <div>
              <h1 className="font-black text-lg text-cafe-black leading-none tracking-tight">
                Fizz & Brew
              </h1>
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-cafe-grey">
                The Spot For Chill
              </span>
            </div>
          </div>

          <div className="h-5 w-px bg-cafe-border hidden md:block" />

          <span className="text-xs font-semibold text-cafe-grey hidden md:block tabular-nums">
            {formattedLiveDate}
          </span>
        </div>

        {/* Telemetry, Reports, Cashier Profile */}
        <div className="flex items-center gap-2">
          {/* Live Shift Timer Badge */}
          <button
            type="button"
            onClick={openShiftModal}
            title="F2"
            className={`h-9 px-3 rounded-xl border text-xs font-bold tabular-nums flex items-center gap-1.5 transition-all cursor-pointer ${activeShift
              ? shiftTimer.isStale
                ? 'bg-red-50 border-red-300 text-red-700'
                : shiftTimer.isExtended
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-cafe-surface border-cafe-border text-cafe-black hover:border-cafe-black/40'
              : 'bg-red-50 border-red-200 text-red-600'
              }`}
          >
            <Clock size={13} className={activeShift ? (shiftTimer.isStale ? 'text-red-500' : 'text-green-600 animate-pulse') : 'text-red-500'} />
            <span>
              {activeShift ? `${shiftTimer.elapsed}` : 'Closed'}
            </span>
          </button>

          {/* Manual Refresh Orders Button */}
          <button
            type="button"
            disabled={ordersLoading}
            onClick={() => void refreshPosOrders()}
            title="Refresh orders"
            aria-label="Refresh orders"
            className="h-9 px-2.5 rounded-xl bg-cafe-surface border border-cafe-border hover:border-cafe-black/40 text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <RefreshCw size={13} className={ordersLoading ? 'animate-spin' : ''} />
            <span className="hidden xl:inline">Refresh</span>
          </button>

          {/* Online Orders Button */}
          <button
            type="button"
            onClick={() => openPosOrdersModal('ONLINE')}
            className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 tabular-nums cursor-pointer transition-colors ${pendingOnlineCount > 0
                ? 'bg-amber-50 border-amber-400 text-amber-950 hover:bg-amber-100'
                : 'bg-cafe-surface border-cafe-border hover:border-cafe-black/40 text-cafe-black'
              }`}
          >
            <Globe size={13} className={pendingOnlineCount > 0 ? 'text-amber-700 animate-pulse' : 'text-cafe-grey'} />
            <span className={pendingOnlineCount > 0 ? 'text-amber-950' : 'text-cafe-grey'}>Online</span>
            <span
              className={`font-mono font-extrabold px-1.5 py-0.5 rounded-md text-[11px] ${pendingOnlineCount > 0
                  ? 'bg-amber-500 text-white'
                  : isWebsitePaused
                    ? 'bg-red-100 text-red-700'
                    : 'bg-cafe-bg text-cafe-black'
                }`}
            >
              {pendingOnlineCount > 0 ? pendingOnlineCount : isWebsitePaused ? 'Paused' : onlineOrders.length}
            </span>
          </button>

          {/* Punched Orders Button */}
          <button
            type="button"
            onClick={() => openPosOrdersModal('PUNCHED')}
            className="h-9 px-3 rounded-xl bg-cafe-surface border border-cafe-border hover:border-cafe-black/40 text-xs font-bold text-cafe-black flex items-center gap-1.5 tabular-nums cursor-pointer transition-colors"
          >
            <span className="text-cafe-grey">Punched</span>
            <span className="font-mono font-extrabold text-amber-800 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px]">
              {punchedOrders.length}
            </span>
          </button>

          {/* Shift Orders Button */}
          <button
            type="button"
            onClick={() => openPosOrdersModal('SHIFT')}
            className="h-9 px-3 rounded-xl bg-cafe-surface border border-cafe-border hover:border-cafe-black/40 text-xs font-bold text-cafe-black flex items-center gap-1.5 tabular-nums cursor-pointer transition-colors"
          >
            <span className="text-cafe-grey">Orders</span>
            <span className="font-mono font-extrabold text-cafe-black px-1.5 py-0.5 rounded-md bg-cafe-bg text-[11px]">
              {shiftOrders.length}
            </span>
          </button>

          {/* Separate Cash Movement Button (only when shift is open) */}
          {activeShift && (
            <button
              type="button"
              onClick={() => setIsCashMovementOpen(true)}
              title="Cash In / Out"
              className="h-9 px-3 rounded-xl bg-cafe-surface border border-cafe-border hover:border-cafe-black/40 text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Wallet size={13} />
              <span>Cash</span>
            </button>
          )}

          {/* Admin Console Pill (Super Admin only) */}
          {userRole === 'SUPER_ADMIN' && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="h-9 px-3 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Shield size={13} />
              <span>Admin</span>
            </button>
          )}

          {/* Cashier / Admin Profile Badge */}
          <div
            className="h-9 px-2.5 rounded-xl bg-cafe-surface border border-cafe-border flex items-center gap-2"
            title={activeShift?.cashierName || 'Cashier'}
          >
            <div className="w-6 h-6 rounded-lg bg-cafe-black text-cafe-bg font-black text-[11px] flex items-center justify-center shrink-0">
              {activeShift?.cashierName ? activeShift.cashierName[0].toUpperCase() : 'A'}
            </div>
            <span className="text-xs font-bold text-cafe-black hidden sm:inline">
              {activeShift?.cashierName || (userRole === 'SUPER_ADMIN' ? 'Admin' : 'Cashier')}
            </span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${activeShift ? 'bg-emerald-500' : 'bg-zinc-300'}`}
            />
          </div>

          {/* Logout button */}
          {onLogout && (
            <button
              type="button"
              onClick={handleLogoutClick}
              title="Logout"
              className="w-9 h-9 rounded-xl bg-cafe-surface border border-cafe-border hover:bg-red-50 hover:text-red-600 hover:border-red-200 flex items-center justify-center text-cafe-grey cursor-pointer transition-colors"
            >
              <LogOut size={14} />
            </button>
          )}
        </div>
      </header>

      {/* New Online Order Visual Alert Banner */}
      {onlineAlertBanner && (
        <div className="shrink-0 relative z-20 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
            <Globe size={15} className="text-amber-700 animate-pulse shrink-0" />
            <span>
              New Online Order #{onlineAlertBanner.tokenNumber}
              {onlineAlertBanner.customerName ? ` from ${onlineAlertBanner.customerName}` : ''} awaiting acceptance!
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openPosOrdersModal('ONLINE')}
              className="h-7 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold cursor-pointer transition-colors"
            >
              Review Online Orders
            </button>
            <button
              type="button"
              onClick={() => setOnlineAlertBanner(null)}
              aria-label="Dismiss online order alert"
              className="w-7 h-7 rounded-lg hover:bg-amber-200/70 text-amber-900 flex items-center justify-center cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace: Left Menu Stage + Right Receipt Cart */}
      <div className="flex-1 min-h-0 flex gap-4 overflow-hidden">
        {/* ========================================================
            LEFT STAGE (~72%): Search, Categories, Product Grid
            ======================================================== */}
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden gap-3.5 relative z-10">
          {/* 2. FULL-WIDTH PILL SEARCH BAR */}
          <div className="w-full relative shrink-0">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-cafe-grey" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search menu..."
              className="w-full h-10 pl-10 pr-14 rounded-xl border border-cafe-border bg-cafe-surface text-xs md:text-sm font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black shadow-2xs placeholder:text-cafe-grey/70 transition-colors"
            />
          </div>

          {/* 3. HERO CATEGORY CARDS STRIP */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none shrink-0">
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
          <div className="relative flex-1 min-h-0 flex flex-col">
            {/* Background Watermark Logo centered behind menu */}
            <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden">
              <img
                src="/logo.png"
                alt="Fizz & Brew Watermark"
                className="w-[420px] sm:w-[520px] md:w-[640px] lg:w-[720px] max-w-[85%] max-h-[85%] object-contain opacity-45 select-none mix-blend-multiply transition-opacity"
              />
            </div>

            <div className="relative z-10 flex-1 overflow-y-auto pr-1 pb-2">
              {displayedProducts.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center rounded-2xl border border-dashed border-cafe-border bg-cafe-surface/70 p-6 text-center">
                  <p className="font-extrabold text-sm text-cafe-black">No items</p>
                  <p className="text-xs text-cafe-grey mt-1">
                    {searchQuery ? `No match for "${searchQuery}"` : 'Empty.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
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
              className="w-full h-12 rounded-xl bg-cafe-black text-cafe-bg px-5 flex items-center justify-between font-extrabold text-xs sm:text-sm shadow-2xl cursor-pointer active:scale-98 transition-transform tabular-nums"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-white/15 text-[11px] flex items-center justify-center font-black">
                  {cartItems.reduce((s, i) => s + i.quantity, 0)}
                </span>
                <span>Cart</span>
              </div>
              <span className="font-mono">Rs. {grandTotal} →</span>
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
            receiptNumber={
              editingOrder
                ? `${editingOrder.dailyTokenNumber}`
                : activeShift?.nextTokenNumber || '1'
            }
            editMode={editingOrder ? editOrderMode : null}
            onCancelEdit={() => {
              setCartItems([]);
              setEditingOrder(null);
              setEditOrderMode('ADD');
              clearDiscountState();
              sessionStorage.removeItem('fb_active_cart');
            }}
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
            items={enrichedCartItems}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onToggleModifier={handleToggleCartModifier}
            subtotal={subtotal}
            discount={discount}
            taxableNetAmount={cartTaxableNet}
            hasNonTaxableItems={hasNonTaxableItems}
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
              if (cartItems.length > 0 && requireActiveShift()) setIsTenderOpen(true);
            }}
            onPunchKOT={handlePunchKOT}
            onVoidCart={() => {
              setCartItems([]);
              setEditingOrder(null);
              setEditOrderMode('ADD');
              clearDiscountState();
              sessionStorage.removeItem('fb_active_cart');
            }}
          />
        </div>
      </div>

      {/* Mobile/Tablet Slide-over Drawer (< lg) */}
      {isMobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
          <div className="w-full max-w-sm h-full p-3 animate-in slide-in-from-right duration-200">
            <OrderReceiptPanel
              receiptNumber={
                editingOrder
                  ? `${editingOrder.dailyTokenNumber}`
                  : activeShift?.nextTokenNumber || '1'
              }
              editMode={editingOrder ? editOrderMode : null}
              onCancelEdit={() => {
                setCartItems([]);
                setEditingOrder(null);
                setEditOrderMode('ADD');
                clearDiscountState();
                sessionStorage.removeItem('fb_active_cart');
              }}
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
              items={enrichedCartItems}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onToggleModifier={handleToggleCartModifier}
              subtotal={subtotal}
              discount={discount}
              taxableNetAmount={cartTaxableNet}
              hasNonTaxableItems={hasNonTaxableItems}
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
                setIsMobileCartOpen(false);
                if (cartItems.length > 0 && requireActiveShift()) setIsTenderOpen(true);
              }}
              onPunchKOT={() => {
                setIsMobileCartOpen(false);
                handlePunchKOT();
              }}
              onVoidCart={() => {
                setCartItems([]);
                setEditingOrder(null);
                setEditOrderMode('ADD');
                clearDiscountState();
                sessionStorage.removeItem('fb_active_cart');
              }}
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
        grandTotal={payingOrder ? Number(payingOrder.grandTotal || 0) : grandTotal}
        netTotal={
          payingOrder
            ? Math.max(
              0,
              Math.round((Number(payingOrder.subtotal || 0) - Number(payingOrder.discountAmount || 0)) * 100) / 100
            )
            : netTotal
        }
        taxableNetAmount={
          payingOrder
            ? (() => {
                const sub = Number(payingOrder.subtotal || 0);
                const disc = Number(payingOrder.discountAmount || 0);
                const net = Math.max(0, Math.round((sub - disc) * 100) / 100);
                const items = payingOrder.items || [];
                if (items.length === 0 || sub <= 0) return net;
                let taxableSub = 0;
                let hasNonTax = false;
                for (const i of items) {
                  const isTax = i.productVariant?.product?.category?.isTaxable !== false &&
                    (variantTaxableMap.get(i.productVariantId) ?? true);
                  if (!isTax) hasNonTax = true;
                  else taxableSub += Number(i.subtotal || 0);
                }
                if (!hasNonTax) return net;
                if (taxableSub <= 0) return 0;
                const propDisc = Math.round(disc * (taxableSub / sub) * 100) / 100;
                return Math.round(Math.max(0, taxableSub - propDisc) * 100) / 100;
              })()
            : cartTaxableNet
        }
        deliveryFee={payingOrder ? Number(payingOrder.deliveryFee || 0) : 0}
        taxConfig={taxConfig}
        onClose={() => {
          setIsTenderOpen(false);
          setPayingOrder(null);
        }}
        onCompletePayment={handleCompletePayment}
      />

      <PosOrdersModal
        isOpen={posOrdersModal.isOpen}
        activeTab={posOrdersModal.tab}
        onChangeTab={(tab) => setPosOrdersModal((prev) => ({ ...prev, tab }))}
        punchedOrders={punchedOrders}
        onlineOrders={onlineOrders}
        shiftOrders={shiftOrders}
        isWebsitePaused={isWebsitePaused}
        websitePauseLoading={websitePauseLoading}
        onToggleWebsitePause={handleToggleWebsitePause}
        loading={ordersLoading}
        error={ordersError}
        onRefresh={refreshPosOrders}
        onAcceptOnlineOrder={handleAcceptOnlineOrder}
        onRejectOnlineOrder={handleRejectOnlineOrder}
        onDispatchOnlineOrder={handleDispatchOnlineOrder}
        onPayPunchedOrder={(order) => {
          setPosOrdersModal((prev) => ({ ...prev, isOpen: false }));
          setPayingOrder(order);
          setIsTenderOpen(true);
        }}
        onToggleReady={async (order) => {
          const nextReady = !order.isReady;
          setPunchedOrders((prev) =>
            prev.map((o) => (o.id === order.id ? { ...o, isReady: nextReady } : o))
          );
          setOnlineOrders((prev) =>
            prev.map((o) => (o.id === order.id ? { ...o, isReady: nextReady } : o))
          );
          try {
            await api.markOrderReady(order.id, nextReady);
          } catch {
            refreshPosOrders();
          }
        }}
        onAddItemsToOrder={(order) => {
          setEditingOrder(order);
          setEditOrderMode('ADD');
          setOrderType(order.orderType || 'DINE_IN');
          if (order.tableNumber) setTableNumber(order.tableNumber);
          setPosOrdersModal((prev) => ({ ...prev, isOpen: false }));
        }}
        onEditOrder={(order) => {
          const loadedCart: CartItem[] = (order.items || []).map((it: any, idx: number) => {
            const mods = (it.modifiers || []).map((m: any) => ({
              id: m.modifierId || m.modifier?.id,
              name: m.modifier?.name || 'Modifier',
              extraPrice: Number(m.extraPrice ?? m.modifier?.extraPrice ?? 0),
            })).filter((m: any) => Boolean(m.id));
            return {
              id: `edit-${it.id || idx}-${Date.now()}`,
              existingOrderItemId: it.id,
              productVariantId: it.productVariantId || it.productVariant?.id,
              productName: it.productVariant?.product?.name || 'Item',
              variantName: it.productVariant?.name || 'Regular',
              quantity: it.quantity,
              unitPrice: Number(it.unitPrice),
              subtotal: Number(it.subtotal),
              modifiers: mods,
              notes: it.notes || undefined,
            };
          });
          clearDiscountState();
          setCartItems(loadedCart);
          setEditingOrder(order);
          setEditOrderMode('EDIT');
          setOrderType(order.orderType === 'TAKEAWAY' ? 'TAKEAWAY' : 'DINE_IN');
          if (order.tableNumber) setTableNumber(order.tableNumber);
          setPosOrdersModal((prev) => ({ ...prev, isOpen: false }));
        }}
        onViewSlip={handleViewOrderSlip}
        onClose={() => setPosOrdersModal((prev) => ({ ...prev, isOpen: false }))}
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
          const nextShift = res.activeShift || res.shift;
          setActiveShift(nextShift);
          try {
            sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(nextShift));
          } catch { }
          setIsShiftOpen(false);
          refreshPosOrders();
        }}
        onCloseShift={async (countedCash, notes, force) => {
          const res = await api.closeShift({ countedCash, notes, force });
          setActiveShift(null);
          setShiftOrders([]);
          try {
            sessionStorage.removeItem('fb_cache_active_shift');
          } catch { }
          return res.summary;
        }}
        onReviewPendingOnlineOrders={() => openPosOrdersModal('ONLINE')}
      />

      <CashMovementModal
        isOpen={isCashMovementOpen}
        activeShift={activeShift}
        onClose={() => setIsCashMovementOpen(false)}
        onRecordCashMovement={async (type, amount, reason) => {
          const res = await api.recordCashMovement({ type, amount, reason });
          const nextShift = res.activeShift ?? (await api.getActiveShift()).activeShift;
          setActiveShift(nextShift);
          try {
            sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(nextShift));
          } catch { }
        }}
      />

      {/* Loyalty Completed Congratulations Modal */}
      {loyaltyRewardModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl text-center space-y-4">
            <div className="text-[10px] font-black uppercase tracking-widest text-cafe-grey tabular-nums">
              Loyalty ({loyaltyRewardModal.targetOrders}/{loyaltyRewardModal.targetOrders})
            </div>
            <h3 className="text-lg font-black tracking-tight text-cafe-black">Unlocked!</h3>
            <div className="p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/50 space-y-1">
              <div className="text-xs font-bold text-cafe-grey">{loyaltyRewardModal.customerName}</div>
              <div className="text-base font-black text-cafe-black">{loyaltyRewardModal.prizeName}</div>
            </div>
            <button
              type="button"
              onClick={() => setLoyaltyRewardModal((prev) => ({ ...prev, isOpen: false }))}
              className="w-full h-9 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha cursor-pointer transition-colors"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Logout Block Dialog if Shift is Open */}
      {isLogoutConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle size={18} />
              <h3 className="font-black text-sm tracking-tight">Close Shift Before Logout</h3>
            </div>
            <p className="text-xs text-cafe-grey leading-relaxed">
              <strong className="text-cafe-black">{activeShift?.cashierName || 'Cashier'}</strong> has an open shift with{' '}
              <strong className="font-mono tabular-nums text-cafe-black">
                Rs. {Number(activeShift?.expectedCash || 0).toLocaleString()}
              </strong>{' '}
              in drawer. Please close the shift before logging out.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsLogoutConfirmOpen(false)}
                className="flex-1 h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover font-bold text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutConfirmOpen(false);
                  openShiftModal();
                }}
                className="flex-1 h-9 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha font-bold text-xs cursor-pointer transition-colors"
              >
                Close Shift
              </button>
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
        includeKot={false}
        initialText={slipModal.initialText}
        receiptData={slipModal.receiptData}
        onClose={() => setSlipModal({ isOpen: false, type: 'RECEIPT' })}
      />

      <Footer className="-mx-3 sm:-mx-4 w-[calc(100%+1.5rem)] sm:w-[calc(100%+2rem)]" />
    </div>
  );
};
