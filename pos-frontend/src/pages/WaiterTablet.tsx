import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  LogOut,
  Clock,
  X,
  ArrowLeftRight,
  Trash2,
  Plus,
  Minus,
  RefreshCw,
  Send,
  UtensilsCrossed,
  FileText,
  CheckCircle2,
  Pencil,
} from 'lucide-react';
import { CategoryHeroCard } from '../components/pos/CategoryHeroCard';
import { Product, ProductVariant } from '../components/pos/ProductCard';
import type { Category } from './CashierPOS';
import { CartItem } from '../components/CartSidebar';
import { Footer } from '../components/Footer';
import { getProductImage } from '../services/beveragePlaceholders';
import { api } from '../services/api';

interface WaiterTabletProps {
  currentUser?: {
    userId: string;
    username: string;
    role: string;
    name: string;
  } | null;
  onLogout?: () => void;
  onSwitchToPOS?: () => void;
}

const DEFAULT_TABLES = [
  { id: 't1', name: 'T-01', label: 'T-01' },
  { id: 't2', name: 'T-02', label: 'T-02' },
  { id: 't3', name: 'T-03', label: 'T-03' },
  { id: 't4', name: 'T-04', label: 'T-04' },
  { id: 't5', name: 'T-05', label: 'T-05' },
  { id: 't6', name: 'T-06', label: 'T-06' },
  { id: 't7', name: 'T-07', label: 'T-07' },
  { id: 't8', name: 'T-08', label: 'T-08' },
];

const readSessionJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const WaiterTablet: React.FC<WaiterTabletProps> = ({
  currentUser,
  onLogout,
  onSwitchToPOS,
}) => {
  const [categories, setCategories] = useState<Category[]>(() =>
    readSessionJson<Category[]>('fb_cache_menu', [])
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => {
    const cached = readSessionJson<Category[]>('fb_cache_menu', []);
    return cached[0]?.id || '';
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    readSessionJson<CartItem[]>('fb_waiter_cart', [])
  );
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState<string>('T-01');
  const [tables, setTables] = useState<Array<{ id: string; name: string; label: string }>>(() =>
    readSessionJson('fb_cache_tables', [])
  );
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerSuggestions, setCustomerSuggestions] = useState<
    Array<{ id: string; name: string | null; phone: string | null; loyaltyPoints: number }>
  >([]);
  const [loyaltyTarget, setLoyaltyTarget] = useState<number>(5);
  const skipNextSearchRef = React.useRef(false);
  const activeOrdersVersionRef = React.useRef<number | undefined>(undefined);
  const [activeShift, setActiveShift] = useState<any>(() =>
    readSessionJson('fb_cache_active_shift', null)
  );
  const [activeOrders, setActiveOrders] = useState<any[]>([]);
  const [isOpenActiveOrdersModal, setIsOpenActiveOrdersModal] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [editingNoteIdx, setEditingNoteIdx] = useState<number | null>(null);
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [editOrderMode, setEditOrderMode] = useState<'ADD' | 'EDIT'>('ADD');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<{ tokenNumber: number; table: string } | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (cartItems.length > 0) {
        sessionStorage.setItem('fb_waiter_cart', JSON.stringify(cartItems));
      } else {
        sessionStorage.removeItem('fb_waiter_cart');
      }
    } catch {}
  }, [cartItems]);

  const loadData = async () => {
    const [menuRes, shiftRes, tableRes, ordersRes] = await Promise.allSettled([
      api.getMenu(),
      api.getActiveShift(),
      api.getTables(),
      api.getActiveOrders(),
    ]);

    if (menuRes.status === 'fulfilled' && menuRes.value.categories?.length > 0) {
      setCategories(menuRes.value.categories);
      setSelectedCategoryId((prev) => prev || menuRes.value.categories[0].id);
      try {
        sessionStorage.setItem('fb_cache_menu', JSON.stringify(menuRes.value.categories));
      } catch {}
    }

    if (shiftRes.status === 'fulfilled') {
      setActiveShift(shiftRes.value.activeShift);
      try {
        sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(shiftRes.value.activeShift));
      } catch {}
    }

    if (tableRes.status === 'fulfilled' && tableRes.value.tables?.length > 0) {
      setTables(tableRes.value.tables);
      try {
        sessionStorage.setItem('fb_cache_tables', JSON.stringify(tableRes.value.tables));
      } catch {}
      if (!tableNumber) {
        setTableNumber(tableRes.value.tables[0].name);
      }
    }

    if (ordersRes.status === 'fulfilled' && !ordersRes.value.unchanged) {
      activeOrdersVersionRef.current = ordersRes.value.version;
      setActiveOrders(
        (ordersRes.value.orders || []).filter((o: any) => o.status === 'PUNCHED' && o.orderType !== 'ONLINE')
      );
    }
  };

  useEffect(() => {
    loadData();

    const syncOrders = () => {
      if (document.visibilityState === 'hidden') return;
      api
        .getActiveOrders(activeOrdersVersionRef.current)
        .then((res) => {
          if (!res.unchanged) {
            activeOrdersVersionRef.current = res.version;
            setActiveOrders(
              (res.orders || []).filter((o: any) => o.status === 'PUNCHED' && o.orderType !== 'ONLINE')
            );
          }
        })
        .catch(() => {});
    };

    const interval = setInterval(syncOrders, 300000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncOrders();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Instant local cache match + fast DB customer search
  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }
    const q = customerPhone.trim() || customerName.trim();
    if (q.length < 2) {
      setCustomerSuggestions([]);
      return;
    }

    const exactPhone = customerPhone.replace(/[\s-]+/g, '').trim();

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchCustomers(q);
        if (cancelled) return;
        setLoyaltyTarget(res.targetOrders || 5);
        const matches = (res.customers || []).filter(
          (c) => !(exactPhone && c.phone === exactPhone && customerName.trim() === (c.name || ''))
        );
        setCustomerSuggestions(matches.slice(0, 12));
      } catch {
        if (!cancelled) setCustomerSuggestions([]);
      }
    }, 150);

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

  // 1-Tap Add directly from variant pill
  const handleOneTapAdd = (product: Product, variant: ProductVariant) => {
    if (!product.isAvailable || !variant.isAvailable) return;
    setCartItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.productVariantId === variant.id);
      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: next[existingIndex].quantity + 1,
          subtotal: (next[existingIndex].quantity + 1) * next[existingIndex].unitPrice,
        };
        return next;
      }
      return [
        ...prev,
        {
          id: `${variant.id}-${Date.now()}`,
          productVariantId: variant.id,
          productName: product.name,
          variantName: variant.name,
          imageUrl: product.imageUrl || undefined,
          unitPrice: Number(variant.price),
          quantity: 1,
          modifiers: [],
          subtotal: Number(variant.price),
        },
      ];
    });
  };

  const handleUpdateQuantity = (index: number, delta: number) => {
    setCartItems((prev) => {
      const next = [...prev];
      const item = next[index];
      if (!item) return prev;
      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        return prev.filter((_, i) => i !== index);
      }
      next[index] = {
        ...item,
        quantity: newQty,
        subtotal: newQty * item.unitPrice,
      };
      return next;
    });
  };

  const handleRemoveItem = (index: number) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index));
    if (editingNoteIdx === index) setEditingNoteIdx(null);
  };

  const handleUpdateNote = (index: number, note: string) => {
    setCartItems((prev) => {
      const next = [...prev];
      if (!next[index]) return prev;
      next[index] = { ...next[index], notes: note || undefined };
      return next;
    });
  };

  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.subtotal, 0),
    [cartItems]
  );

  const totalItemCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartQtyByVariant = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cartItems) {
      map[item.productVariantId] = (map[item.productVariantId] || 0) + item.quantity;
    }
    return map;
  }, [cartItems]);

  const occupiedTableSet = useMemo(() => {
    const set = new Set<string>();
    for (const ord of activeOrders) {
      if (ord.status === 'PUNCHED' && ord.tableNumber) {
        set.add(ord.tableNumber);
      }
    }
    return set;
  }, [activeOrders]);

  const handlePunchKOT = async () => {
    if (cartItems.length === 0 || isSubmitting) return;
    if (!activeShift) {
      setErrorToast('No active shift open on Counter POS. Ask cashier to open shift.');
      setTimeout(() => setErrorToast(null), 5000);
      return;
    }

    const currentCart = [...cartItems];
    const currentOrderType = orderType;
    const currentTable = orderType === 'DINE_IN' ? tableNumber : undefined;
    const currentCustomerName = customerName.trim() || undefined;
    const currentCustomerPhone = customerPhone.trim() || undefined;
    const targetEditOrder = editingOrder;
    const targetEditMode = editOrderMode;
    const optimisticToken = targetEditOrder
      ? targetEditOrder.dailyTokenNumber
      : activeShift?.nextTokenNumber || 1;

    setCartItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setEditingNoteIdx(null);
    setEditingOrder(null);
    setEditOrderMode('ADD');
    sessionStorage.removeItem('fb_waiter_cart');
    setErrorToast(null);

    // 0ms Optimistic UI update when appending or editing an existing order
    if (targetEditOrder) {
      const optimisticItems = currentCart.map((item, idx) => ({
        id: item.existingOrderItemId || `opt-${Date.now()}-${idx}`,
        quantity: item.quantity,
        subtotal: item.subtotal,
        isEdited: targetEditMode === 'EDIT',
        productVariant: {
          name: item.variantName,
          product: { name: item.productName },
        },
      }));

      setActiveOrders((prev) =>
        prev.map((o) =>
          o.id === targetEditOrder.id
            ? targetEditMode === 'EDIT'
              ? {
                  ...o,
                  isReady: false,
                  isEdited: true,
                  subtotal,
                  grandTotal: subtotal,
                  items: optimisticItems,
                }
              : {
                  ...o,
                  isReady: false,
                  subtotal: Number(o.subtotal || 0) + subtotal,
                  grandTotal: Number(o.grandTotal || 0) + subtotal,
                  items: [...(o.items || []), ...optimisticItems],
                }
            : o
        )
      );
      setSuccessToast({
        tokenNumber: targetEditOrder.dailyTokenNumber,
        table: currentTable || currentOrderType,
      });
      setTimeout(() => setSuccessToast(null), 4000);
    }

    setIsSubmitting(true);

    try {
      const itemsPayload = currentCart.map((item) => ({
        ...(targetEditMode === 'EDIT' && item.existingOrderItemId ? { id: item.existingOrderItemId } : {}),
        productVariantId: item.productVariantId,
        quantity: item.quantity,
        modifierIds: item.modifiers ? item.modifiers.map((m) => m.id) : [],
        notes: item.notes,
      }));

      const { order } = targetEditOrder
        ? targetEditMode === 'EDIT'
          ? await api.editOrderItems(targetEditOrder.id, itemsPayload)
          : await api.addOrderItems(targetEditOrder.id, itemsPayload)
        : await api.createOrder({
            orderType: currentOrderType,
            tableNumber: currentTable,
            customerName: currentCustomerName,
            customerPhone: currentCustomerPhone,
            items: itemsPayload,
          });

      const finalToken = order.dailyTokenNumber || optimisticToken;
      if (!targetEditOrder) {
        setActiveShift((prev: any) =>
          prev ? { ...prev, nextTokenNumber: finalToken + 1 } : prev
        );
      }
      setSuccessToast({
        tokenNumber: finalToken,
        table: currentTable || currentOrderType,
      });
      setTimeout(() => setSuccessToast(null), 4000);

      // Reconcile local activeOrders directly from server response (no extra GET round-trip)
      setActiveOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
    } catch (err: any) {
      // Restore cart & customer info so Wi-Fi/API failures never lose the waiter's order
      setCartItems(currentCart);
      setCustomerName(currentCustomerName || '');
      setCustomerPhone(currentCustomerPhone || '');
      setEditingOrder(targetEditOrder);
      setEditOrderMode(targetEditMode);
      try {
        sessionStorage.setItem('fb_waiter_cart', JSON.stringify(currentCart));
      } catch {}
      if (targetEditOrder) {
        api
          .getActiveOrders()
          .then((r) =>
            setActiveOrders(
              (r.orders || []).filter((o: any) => o.status === 'PUNCHED' && o.orderType !== 'ONLINE')
            )
          )
          .catch(() => {});
      }
      setErrorToast(err.message || 'Failed to punch order to kitchen');
      setTimeout(() => setErrorToast(null), 5000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkCollected = async (orderId: string) => {
    setActiveOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, isReady: false, isCollected: true } : o))
    );
    try {
      await api.markOrderCollected(orderId);
    } catch {
      api
        .getActiveOrders()
        .then((res) => {
          if (!res.unchanged) {
            activeOrdersVersionRef.current = res.version;
            setActiveOrders(
              (res.orders || []).filter((o: any) => o.status === 'PUNCHED' && o.orderType !== 'ONLINE')
            );
          }
        })
        .catch(() => {});
    }
  };

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId),
    [categories, selectedCategoryId]
  );

  const displayedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length > 0) {
      return categories.flatMap((c) =>
        c.products
          .filter((p) => p.name.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
          .map((p) => ({ ...p, categoryName: c.name }))
      );
    }
    return (activeCategory?.products || []).map((p) => ({
      ...p,
      categoryName: activeCategory?.name || '',
    }));
  }, [categories, activeCategory, searchQuery]);

  const formattedLiveDate = useMemo(
    () =>
      new Date().toLocaleDateString('en-PK', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  const displayTables = tables.length > 0 ? tables : DEFAULT_TABLES;
  const punchedOrdersCount = activeOrders.filter(
    (o: any) => o.status === 'PUNCHED' && o.orderType !== 'ONLINE'
  ).length;
  const readyOrders = activeOrders.filter((o: any) => o.isReady);
  const activeTargetLabel = orderType === 'DINE_IN' ? tableNumber : 'Takeaway';

  // Reusable Waiter Cart Panel (Desktop/Tablet Landscape + Mobile Drawer)
  const isEditMode = Boolean(editingOrder && editOrderMode === 'EDIT');
  const renderCartPanel = (onCloseDrawer?: () => void) => (
    <aside className={`w-full md:w-72 lg:w-80 xl:w-96 h-full rounded-2xl p-4 flex flex-col justify-between shrink-0 shadow-sm relative overflow-hidden transition-colors ${
      isEditMode
        ? 'bg-orange-50/90 border-2 border-orange-400'
        : 'bg-cafe-surface border border-cafe-border/90'
    }`}>
      {isEditMode && editingOrder && (
        <div className="mb-3 -mx-4 -mt-4 px-4 py-2.5 bg-orange-500 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Pencil size={15} strokeWidth={2.5} />
            <div>
              <div className="text-xs font-black uppercase tracking-wider leading-tight">
                EDIT MODE
              </div>
              <div className="text-[11px] font-semibold opacity-95">
                Order #{editingOrder.dailyTokenNumber} ({editingOrder.tableNumber || editingOrder.orderType})
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingOrder(null);
              setEditOrderMode('ADD');
              setCartItems([]);
            }}
            className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold cursor-pointer transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
      {/* Cart Header */}
      <div className="pb-3 border-b border-cafe-border/70">
        <div className="flex items-center justify-between">
          {onCloseDrawer ? (
            <button
              type="button"
              onClick={onCloseDrawer}
              title="Close"
              className="w-8 h-8 rounded-xl border border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
            >
              <X size={15} />
            </button>
          ) : (
            <div className="w-8 h-8 rounded-xl bg-cafe-bg/70 border border-cafe-border flex items-center justify-center text-cafe-black">
              <UtensilsCrossed size={14} />
            </div>
          )}

          <div className="text-center">
            <h3 className="font-black text-sm tracking-tight text-cafe-black">
              {editingOrder
                ? editOrderMode === 'EDIT'
                  ? `Edit #${editingOrder.dailyTokenNumber}`
                  : `Add to #${editingOrder.dailyTokenNumber}`
                : `Order · ${activeTargetLabel}`}
            </h3>
            <span className="text-[11px] font-mono tabular-nums font-bold text-cafe-grey">
              {editingOrder
                ? editingOrder.tableNumber || editingOrder.orderType
                : `Next #${activeShift?.nextTokenNumber || '1'}`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setCartItems([]);
              setEditingOrder(null);
              setEditOrderMode('ADD');
              sessionStorage.removeItem('fb_waiter_cart');
            }}
            disabled={cartItems.length === 0 && !editingOrder}
            title={editingOrder ? (editOrderMode === 'EDIT' ? 'Cancel Edit' : 'Cancel Add-On') : 'Clear Cart'}
            className="w-8 h-8 rounded-xl border border-cafe-border bg-cafe-bg/60 hover:bg-red-50 hover:text-red-600 hover:border-red-200 flex items-center justify-center text-cafe-grey cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>

        {editingOrder && (
          <div className={`mt-2.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
            editOrderMode === 'EDIT'
              ? 'bg-orange-50 border-orange-300 text-orange-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}>
            <span>
              {editOrderMode === 'EDIT' ? 'Editing Order' : 'Adding items to Order'} #{editingOrder.dailyTokenNumber} (
              {editingOrder.tableNumber || editingOrder.orderType})
            </span>
            <button
              type="button"
              onClick={() => {
                setEditingOrder(null);
                setEditOrderMode('ADD');
                if (editOrderMode === 'EDIT') setCartItems([]);
              }}
              className="hover:text-cafe-black cursor-pointer"
              title="Cancel"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Optional Guest Phone & Name with DB Typeahead */}
        <div className="mt-3 space-y-2 relative">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-cafe-border bg-cafe-bg/45 px-3 py-1.5 flex items-center focus-within:border-cafe-black transition-colors">
              <input
                type="tel"
                placeholder="Phone #"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full text-xs font-mono tabular-nums font-medium text-cafe-black bg-transparent focus:outline-hidden placeholder:text-cafe-grey/70"
              />
            </div>
            <div className="rounded-xl border border-cafe-border bg-cafe-bg/45 px-3 py-1.5 flex items-center focus-within:border-cafe-black transition-colors">
              <input
                type="text"
                placeholder="Guest Name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full text-xs font-medium text-cafe-black bg-transparent focus:outline-hidden placeholder:text-cafe-grey/70"
              />
            </div>
          </div>

          {customerSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-9 z-30 rounded-xl border border-cafe-border bg-cafe-surface shadow-lg overflow-hidden max-h-40 overflow-y-auto divide-y divide-cafe-border/60">
              {customerSuggestions.map((cust) => (
                <button
                  key={cust.id}
                  type="button"
                  onClick={() => handleSelectCustomerSuggestion(cust)}
                  className="w-full px-3 py-2 text-left hover:bg-cafe-bg/70 flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <span className="font-bold text-cafe-black truncate">
                    {cust.name || 'Customer'}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-cafe-grey shrink-0">
                    {cust.phone || '—'} · {cust.loyaltyPoints}/{loyaltyTarget}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Cart Items List */}
      <div className="flex-1 overflow-y-auto py-2.5 space-y-2 min-h-0 scrollbar-none">
        <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey px-0.5">
          <span>Items</span>
          <span className="tabular-nums">{totalItemCount}</span>
        </div>

        {cartItems.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-cafe-grey text-center p-4">
            <span className="text-xs font-semibold">Tap any size button to add</span>
          </div>
        ) : (
          cartItems.map((item, idx) => {
            const itemImg = item.imageUrl || getProductImage(item.productName, item.variantName);
            const isEditingNote = editingNoteIdx === idx;
            return (
              <div
                key={`${item.productVariantId}-${idx}`}
                className="p-2.5 rounded-xl border border-cafe-border/75 bg-cafe-bg/45 space-y-2 hover:border-cafe-black/35 transition-colors"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-cafe-surface border border-cafe-border/80 overflow-hidden shrink-0 flex items-center justify-center p-0.5">
                    <img
                      src={itemImg}
                      alt={item.productName}
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getProductImage(item.productName, item.variantName);
                      }}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <h5 className="font-extrabold text-xs text-cafe-black leading-tight truncate">
                        {item.productName}
                      </h5>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        title="Remove"
                        className="text-cafe-grey hover:text-red-500 p-0.5 rounded cursor-pointer transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <p className="text-[11px] text-cafe-grey tabular-nums truncate mt-0.5">
                      Rs. {item.unitPrice} × {item.quantity} ·{' '}
                      <span className="font-semibold text-cafe-black">{item.variantName}</span>
                    </p>
                  </div>

                  <div className="flex flex-col items-end justify-between shrink-0 h-10">
                    <span className="font-mono tabular-nums font-extrabold text-xs text-cafe-black">
                      Rs. {item.subtotal}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg border border-cafe-border bg-cafe-surface px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(idx, -1)}
                        className="w-5 h-5 rounded flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
                      >
                        <Minus size={11} strokeWidth={2.5} />
                      </button>
                      <span className="text-[11px] font-mono tabular-nums font-extrabold px-1 text-cafe-black">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(idx, 1)}
                        className="w-5 h-5 rounded flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
                      >
                        <Plus size={11} strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>

                {!isEditingNote && (
                  <button
                    type="button"
                    onClick={() => setEditingNoteIdx(idx)}
                    className={`w-full text-left px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      item.notes
                        ? 'bg-cafe-surface border-cafe-black/40 text-cafe-black'
                        : 'bg-cafe-surface/60 border-dashed border-cafe-border text-cafe-grey hover:text-cafe-black hover:border-cafe-black/40'
                    }`}
                  >
                    <FileText size={11} className="shrink-0" />
                    <span className="truncate">
                      {item.notes ? item.notes : '+ Add Kitchen Note (Less Sugar, No Ice...)'}
                    </span>
                  </button>
                )}

                {isEditingNote && (
                  <div className="pt-1 space-y-1.5">
                    <div className="flex flex-wrap gap-1">
                      {['Less Sugar', 'No Ice', 'Extra Hot', 'Decaf'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            const current = item.notes?.trim() || '';
                            const next = current ? `${current}, ${preset}` : preset;
                            handleUpdateNote(idx, next);
                          }}
                          className="px-2 py-0.5 rounded-md bg-cafe-surface border border-cafe-border text-[10px] font-bold text-cafe-black hover:bg-cafe-black hover:text-cafe-bg cursor-pointer transition-colors"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        placeholder="Kitchen note (e.g. No Ice)..."
                        value={item.notes || ''}
                        onChange={(e) => handleUpdateNote(idx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setEditingNoteIdx(null);
                        }}
                        className="flex-1 h-7 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface text-[11px] font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
                      />
                      <button
                        type="button"
                        onClick={() => setEditingNoteIdx(null)}
                        className="h-7 px-2.5 rounded-lg bg-cafe-black text-cafe-bg text-[10px] font-bold cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer Totals + Punch KOT */}
      <div className="pt-3 border-t border-cafe-border/70 space-y-2">
        <div className="flex items-center justify-between text-sm font-black text-cafe-black pt-1 border-t border-dashed border-cafe-border">
          <span>Est. Total</span>
          <span className="text-base font-mono tabular-nums text-cafe-black">Rs. {subtotal}</span>
        </div>

        <button
          type="button"
          disabled={cartItems.length === 0 || isSubmitting}
          onClick={() => {
            if (onCloseDrawer) onCloseDrawer();
            handlePunchKOT();
          }}
          className="w-full h-11 rounded-xl bg-cafe-black text-cafe-bg px-5 flex items-center justify-center gap-2 font-extrabold text-sm hover:bg-cafe-mocha cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-98 transition-all"
        >
          <Send size={14} />
          <span className="tracking-tight">
            {isSubmitting
              ? 'Saving...'
              : editingOrder
                ? editOrderMode === 'EDIT'
                  ? `Save Changes #${editingOrder.dailyTokenNumber}`
                  : `Add to #${editingOrder.dailyTokenNumber}`
                : 'Punch KOT'}
          </span>
        </button>
      </div>
    </aside>
  );

  return (
    <div className="h-[100dvh] w-full bg-cafe-bg p-3 sm:p-4 pb-0 sm:pb-0 flex flex-col gap-3 overflow-hidden font-sans select-none relative">
      {/* 1. FULL-WIDTH TOP HEADER BAR (Matches CashierPOS) */}
      <header className="h-14 flex items-center justify-between shrink-0 px-1 relative z-10">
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
                Waiter Terminal
              </span>
            </div>
          </div>

          <div className="h-5 w-px bg-cafe-border hidden md:block" />

          <span className="text-xs font-semibold text-cafe-grey hidden md:block tabular-nums">
            {formattedLiveDate}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Counter Status Pill */}
          <div
            className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              activeShift
                ? 'bg-cafe-surface border-cafe-border text-cafe-black'
                : 'bg-red-50 border-red-200 text-red-600'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeShift ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'
              }`}
            />
            <span>{activeShift ? 'Counter Open' : 'Counter Closed'}</span>
          </div>

          {/* Manual Refresh Button */}
          <button
            type="button"
            disabled={isRefreshing}
            onClick={async () => {
              setIsRefreshing(true);
              try {
                const [shiftRes, tableRes, ordersRes] = await Promise.allSettled([
                  api.getActiveShift(),
                  api.getTables(),
                  api.getActiveOrders(),
                ]);
                if (shiftRes.status === 'fulfilled') setActiveShift(shiftRes.value.activeShift);
                if (tableRes.status === 'fulfilled' && tableRes.value.tables?.length > 0) {
                  setTables(tableRes.value.tables);
                }
                if (ordersRes.status === 'fulfilled' && !ordersRes.value.unchanged) {
                  activeOrdersVersionRef.current = ordersRes.value.version;
                  setActiveOrders(
                    (ordersRes.value.orders || []).filter(
                      (o: any) => o.status === 'PUNCHED' && o.orderType !== 'ONLINE'
                    )
                  );
                }
              } finally {
                setIsRefreshing(false);
              }
            }}
            title="Refresh orders & tables"
            aria-label="Refresh orders and tables"
            className="h-9 px-2.5 rounded-xl bg-cafe-surface border border-cafe-border hover:border-cafe-black/40 text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {/* Punched Orders Button */}
          <button
            type="button"
            onClick={() => setIsOpenActiveOrdersModal(true)}
            className="h-9 px-3 rounded-xl bg-cafe-surface border border-cafe-border hover:border-cafe-black/40 text-xs font-bold text-cafe-black flex items-center gap-1.5 tabular-nums cursor-pointer transition-colors"
          >
            <span className="text-cafe-grey">Punched</span>
            <span className="font-mono font-extrabold text-amber-800 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px]">
              {punchedOrdersCount}
            </span>
            {readyOrders.length > 0 && (
              <span className="font-mono font-extrabold text-emerald-800 px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-300 text-[11px] animate-pulse">
                {readyOrders.length} Ready
              </span>
            )}
          </button>

          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="h-9 px-3 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeftRight size={13} />
              <span>POS</span>
            </button>
          )}

          {/* Waiter Profile Badge */}
          <div
            className="h-9 px-2.5 rounded-xl bg-cafe-surface border border-cafe-border flex items-center gap-2"
            title={currentUser?.name || 'Waiter'}
          >
            <div className="w-6 h-6 rounded-lg bg-cafe-black text-cafe-bg font-black text-[11px] flex items-center justify-center shrink-0">
              {currentUser?.name ? currentUser.name[0].toUpperCase() : 'W'}
            </div>
            <span className="text-xs font-bold text-cafe-black hidden sm:inline">
              {currentUser?.name || 'Waiter'}
            </span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeShift ? 'bg-emerald-500' : 'bg-zinc-300'
              }`}
            />
          </div>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Logout"
              className="w-9 h-9 rounded-xl bg-cafe-surface border border-cafe-border hover:bg-red-50 hover:text-red-600 hover:border-red-200 flex items-center justify-center text-cafe-grey cursor-pointer transition-colors"
            >
              <LogOut size={14} />
            </button>
          )}
        </div>
      </header>

      {/* 2. 1-TAP TABLE & ORDER TYPE STRIP (Waiter-First Ergonomics) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none shrink-0 relative z-10">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey shrink-0 px-1">
          Table
        </span>
        {displayTables.map((t) => {
          const isSelected = orderType === 'DINE_IN' && tableNumber === t.name;
          const isOccupied = occupiedTableSet.has(t.name);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setOrderType('DINE_IN');
                setTableNumber(t.name);
              }}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border shrink-0 flex items-center gap-1.5 cursor-pointer transition-all ${
                isSelected
                  ? 'bg-cafe-black text-cafe-bg border-cafe-black shadow-2xs'
                  : isOccupied
                    ? 'bg-amber-50 border-amber-300 text-amber-900 hover:border-cafe-black/40'
                    : 'bg-cafe-surface border-cafe-border text-cafe-black hover:border-cafe-black/40'
              }`}
            >
              <span>{t.name}</span>
              {isOccupied && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSelected ? 'bg-amber-400' : 'bg-amber-500'
                  }`}
                />
              )}
            </button>
          );
        })}

        <div className="h-5 w-px bg-cafe-border shrink-0 mx-0.5" />

        <button
          type="button"
          onClick={() => setOrderType('TAKEAWAY')}
          className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border shrink-0 cursor-pointer transition-all ${
            orderType === 'TAKEAWAY'
              ? 'bg-cafe-black text-cafe-bg border-cafe-black shadow-2xs'
              : 'bg-cafe-surface border-cafe-border text-cafe-black hover:border-cafe-black/40'
          }`}
        >
          Takeaway
        </button>
      </div>

      {/* Live Ready-to-Serve Alert Banner */}
      {readyOrders.length > 0 && (
        <button
          type="button"
          onClick={() => setIsOpenActiveOrdersModal(true)}
          className="w-full px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-between gap-2 shadow-sm hover:bg-emerald-700 cursor-pointer shrink-0 transition-colors"
        >
          <span className="flex items-center gap-2 truncate">
            <CheckCircle2 size={15} className="shrink-0" />
            <span className="truncate">
              READY TO SERVE:{' '}
              {readyOrders
                .map((o: any) => `#${o.dailyTokenNumber} (${o.tableNumber || o.orderType})`)
                .join(' · ')}
            </span>
          </span>
          <span className="text-[11px] font-mono shrink-0 underline">View</span>
        </button>
      )}

      {/* 3. MAIN WORKSPACE: Left Menu Stage + Right Cart */}
      <div className="flex-1 min-h-0 flex gap-4 overflow-hidden">
        <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden gap-3 relative z-10">
          {/* Search Bar */}
          <div className="w-full relative shrink-0">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-cafe-grey" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search menu..."
              className="w-full h-10 pl-10 pr-10 rounded-xl border border-cafe-border bg-cafe-surface text-xs md:text-sm font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black shadow-2xs placeholder:text-cafe-grey/70 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-cafe-grey hover:text-cafe-black cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Hero Category Cards Strip (Matches CashierPOS) */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none shrink-0">
            {categories.map((cat) => {
              const isSelected = cat.id === selectedCategoryId && searchQuery.trim().length === 0;
              const isCategoryLowStock = cat.products.some(
                (p) => !p.isAvailable || p.variants.some((v) => !v.isAvailable)
              );
              return (
                <CategoryHeroCard
                  key={cat.id}
                  id={cat.id}
                  name={cat.name}
                  itemCount={cat.products.length}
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

          {/* 1-Tap Waiter Product Grid with Background Watermark */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden">
              <img
                src="/logo.png"
                alt="Fizz & Brew Watermark"
                className="w-[420px] sm:w-[520px] md:w-[600px] max-w-[85%] max-h-[85%] object-contain opacity-45 select-none mix-blend-multiply transition-opacity"
              />
            </div>

            <div className="relative z-10 flex-1 overflow-y-auto pr-1 pb-16 md:pb-2">
              {displayedProducts.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center rounded-2xl border border-dashed border-cafe-border bg-cafe-surface/70 p-6 text-center">
                  <p className="font-extrabold text-sm text-cafe-black">No items</p>
                  <p className="text-xs text-cafe-grey mt-1">
                    {searchQuery ? `No match for "${searchQuery}"` : 'Empty.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {displayedProducts.map((prod) => {
                    const sortedVariants = [...(prod.variants || [])].sort((a, b) => {
                      if (a.name.toLowerCase().includes('reg')) return -1;
                      if (b.name.toLowerCase().includes('reg')) return 1;
                      return 0;
                    });
                    const imageSrc = getProductImage(prod.name, prod.categoryName, prod.imageUrl);

                    return (
                      <div
                        key={prod.id}
                        className={`rounded-2xl bg-cafe-surface border border-cafe-border p-3 flex flex-col justify-between gap-2.5 transition-all relative ${
                          !prod.isAvailable
                            ? 'opacity-55 bg-cafe-bg/40'
                            : 'hover:shadow-md hover:border-cafe-black/45'
                        }`}
                      >
                        {!prod.isAvailable && (
                          <span className="absolute top-2.5 right-2.5 text-[9px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-cafe-black text-cafe-bg tracking-wider">
                            Sold Out
                          </span>
                        )}

                        {/* Compact Header: Small Thumbnail + Name */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-cafe-bg/60 border border-cafe-border/80 overflow-hidden shrink-0 flex items-center justify-center p-1">
                            <img
                              src={imageSrc}
                              alt={prod.name}
                              loading="lazy"
                              className="max-h-full max-w-full object-contain"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = getProductImage(
                                  prod.name,
                                  prod.categoryName,
                                  null
                                );
                              }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="block text-[9px] font-extrabold uppercase tracking-wider text-cafe-grey truncate">
                              {prod.categoryName}
                            </span>
                            <h4 className="font-extrabold text-xs sm:text-sm tracking-tight text-cafe-black leading-tight truncate">
                              {prod.name}
                            </h4>
                          </div>
                        </div>

                        {/* 1-Tap Variant Buttons */}
                        <div className="space-y-1.5">
                          {sortedVariants.map((v) => {
                            const qtyInCart = cartQtyByVariant[v.id] || 0;
                            const disabled = !prod.isAvailable || !v.isAvailable;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => handleOneTapAdd(prod, v)}
                                className={`w-full h-9 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 transition-all cursor-pointer active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed ${
                                  qtyInCart > 0
                                    ? 'bg-cafe-black text-cafe-bg border-cafe-black shadow-2xs'
                                    : 'bg-cafe-bg/60 border-cafe-border text-cafe-black hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 truncate">
                                  <span>{v.name}</span>
                                  {qtyInCart > 0 && (
                                    <span className="px-1.5 py-0.2 rounded-md bg-white/20 text-[10px] font-mono">
                                      ×{qtyInCart}
                                    </span>
                                  )}
                                </span>
                                <span className="font-mono tabular-nums shrink-0">
                                  Rs. {Number(v.price)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Portrait Mobile Floating Cart Pill (< md) */}
        {cartItems.length > 0 && (
          <div className="md:hidden fixed bottom-4 left-4 right-4 z-30 animate-in slide-in-from-bottom duration-200">
            <button
              type="button"
              onClick={() => setIsMobileCartOpen(true)}
              className="w-full h-12 rounded-xl bg-cafe-black text-cafe-bg px-5 flex items-center justify-between font-extrabold text-xs sm:text-sm shadow-2xl cursor-pointer active:scale-98 transition-transform tabular-nums"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-white/15 text-[11px] flex items-center justify-center font-black">
                  {totalItemCount}
                </span>
                <span>{activeTargetLabel}</span>
              </div>
              <span className="font-mono">Rs. {subtotal} →</span>
            </button>
          </div>
        )}

        {/* Tablet Landscape & Desktop Persistent Cart Sidebar (md:block) */}
        <div className="hidden md:block h-full shrink-0 relative z-10">
          {renderCartPanel()}
        </div>
      </div>

      {/* Portrait Mobile Slide-over Drawer (< md) */}
      {isMobileCartOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
          <div className="w-full max-w-sm h-full p-3 animate-in slide-in-from-right duration-200">
            {renderCartPanel(() => setIsMobileCartOpen(false))}
          </div>
        </div>
      )}

      {/* Toasts */}
      {successToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <span>
            KOT Punched · Token #{successToast.tokenNumber} ({successToast.table})
          </span>
        </div>
      )}
      {errorToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <span>{errorToast}</span>
        </div>
      )}

      {/* Punched / Active Orders Modal */}
      {isOpenActiveOrdersModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs select-none">
          <div className="w-full max-w-lg rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-cafe-border">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-cafe-black" />
                <h3 className="font-black text-sm text-cafe-black">
                  Punched Orders ({activeOrders.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpenActiveOrdersModal(false)}
                className="w-8 h-8 rounded-xl border border-cafe-border bg-cafe-bg hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {activeOrders.length === 0 ? (
                <div className="py-12 text-center text-cafe-grey text-xs font-semibold">
                  No active orders on the floor.
                </div>
              ) : (
                [...activeOrders]
                  .sort((a, b) => Number(Boolean(b.isReady)) - Number(Boolean(a.isReady)))
                  .map((ord) => (
                  <div
                    key={ord.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      ord.isReady
                        ? 'border-emerald-400 bg-emerald-50/70'
                        : 'border-cafe-border bg-cafe-bg/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-sm text-cafe-black">
                          #{ord.dailyTokenNumber}
                        </span>
                        <span className="text-xs font-semibold text-cafe-grey">
                          · {ord.tableNumber || ord.orderType}
                        </span>
                        {ord.isEdited && (
                          <span className="text-[11px] font-bold text-orange-700">
                            · Edited
                          </span>
                        )}
                      </div>
                      {ord.isReady ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-extrabold uppercase tracking-wider text-[10px] flex items-center gap-1">
                          <CheckCircle2 size={10} />
                          <span>READY</span>
                        </span>
                      ) : ord.isCollected ? (
                        <span className="px-2 py-0.5 rounded-md bg-cafe-surface border border-cafe-border text-cafe-grey font-extrabold uppercase tracking-wider text-[10px] flex items-center gap-1">
                          <CheckCircle2 size={10} />
                          <span>COLLECTED</span>
                        </span>
                      ) : (
                        <span className="font-extrabold text-amber-700 uppercase tracking-wider text-[10px]">
                          {ord.status}
                        </span>
                      )}
                    </div>

                    <div className="text-cafe-grey text-[11px] space-y-0.5">
                      {ord.items.map((it: any) => (
                        <div key={it.id} className="flex justify-between gap-2">
                          <span>
                            {it.quantity}× {it.productVariant.product.name} ({it.productVariant.name})
                            {it.isEdited && (
                              <span className="ml-1 text-[11px] font-semibold text-orange-700">
                                (edited)
                              </span>
                            )}
                          </span>
                          <span className="font-mono tabular-nums shrink-0">
                            Rs. {Number(it.subtotal).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-cafe-border/60 gap-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[11px] font-bold text-cafe-grey">Total</span>
                        <span className="font-mono tabular-nums font-black text-xs text-cafe-black">
                          Rs. {Number(ord.grandTotal).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {ord.isReady && (
                          <button
                            type="button"
                            onClick={() => handleMarkCollected(ord.id)}
                            className="h-8 px-3 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shadow-2xs transition-all"
                          >
                            <CheckCircle2 size={12} strokeWidth={2.5} />
                            <span>Collected</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOrder(ord);
                            setEditOrderMode('ADD');
                            setOrderType(ord.orderType === 'TAKEAWAY' ? 'TAKEAWAY' : 'DINE_IN');
                            if (ord.tableNumber) setTableNumber(ord.tableNumber);
                            setIsOpenActiveOrdersModal(false);
                          }}
                          className="h-8 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black text-[11px] font-extrabold text-cafe-black flex items-center gap-1 cursor-pointer shadow-2xs transition-all"
                        >
                          <Plus size={12} strokeWidth={2.5} />
                          <span>Add Items</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const loadedCart: CartItem[] = (ord.items || []).map((it: any, idx: number) => {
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
                            setCartItems(loadedCart);
                            setEditingOrder(ord);
                            setEditOrderMode('EDIT');
                            setOrderType(ord.orderType === 'TAKEAWAY' ? 'TAKEAWAY' : 'DINE_IN');
                            if (ord.tableNumber) setTableNumber(ord.tableNumber);
                            setIsOpenActiveOrdersModal(false);
                          }}
                          className="h-8 px-3 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 text-[11px] font-extrabold text-orange-800 flex items-center gap-1 cursor-pointer shadow-2xs transition-all"
                        >
                          <Pencil size={12} strokeWidth={2.5} />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-cafe-border flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpenActiveOrdersModal(false)}
                className="h-9 px-4 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold cursor-pointer hover:bg-cafe-mocha transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer className="-mx-3 sm:-mx-4 w-[calc(100%+1.5rem)] sm:w-[calc(100%+2rem)]" />
    </div>
  );
};
