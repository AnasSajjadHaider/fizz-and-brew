import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ThermalSlipModal } from '../components/ThermalSlipModal';
import { formatKotText } from '../services/receiptFormatter';
import {
  UtensilsCrossed,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Clock,
  LogOut,
  Send,
  X,
  Coffee,
} from 'lucide-react';

interface WaiterCartItem {
  productVariantId: string;
  productName: string;
  variantName: string;
  price: number;
  quantity: number;
  notes?: string;
}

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

export const WaiterTablet: React.FC<WaiterTabletProps> = ({
  currentUser,
  onLogout,
  onSwitchToPOS,
}) => {
  const [categories, setCategories] = useState<any[]>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_menu');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [activeTable, setActiveTable] = useState<string>('T-01');
  const [cart, setCart] = useState<WaiterCartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [activeOrders, setActiveOrders] = useState<any[]>([]);
  const [isOpenActiveOrdersModal, setIsOpenActiveOrdersModal] = useState(false);
  const [slipModal, setSlipModal] = useState<{
    isOpen: boolean;
    orderId?: string;
    initialText?: string;
  }>({ isOpen: false });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<{ tokenNumber: number; table: string } | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const tables = ['T-01', 'T-02', 'T-03', 'T-04', 'T-05', 'T-06', 'T-07', 'T-08', 'Takeaway'];

  // Load Menu and Active Orders
  const loadData = async () => {
    try {
      const [menuRes, ordersRes] = await Promise.all([
        api.getMenu(),
        api.getActiveOrders(),
      ]);
      setCategories(menuRes.categories);
      sessionStorage.setItem('fb_cache_menu', JSON.stringify(menuRes.categories));
      setActiveOrders(ordersRes.orders);
    } catch (err: any) {
      console.error('Failed to load waiter data', err);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15000); // 15s polling for active orders sync
    return () => clearInterval(interval);
  }, []);

  // Add Item to Cart
  const handleAddToCart = (product: any, variant: any) => {
    if (!product.isAvailable || !variant.isAvailable) return;

    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.productVariantId === variant.id);
      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex].quantity += 1;
        return next;
      }
      return [
        ...prev,
        {
          productVariantId: variant.id,
          productName: product.name,
          variantName: variant.name,
          price: Number(variant.price),
          quantity: 1,
        },
      ];
    });
  };

  const handleUpdateQuantity = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productVariantId === variantId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as WaiterCartItem[]
    );
  };

  const handleRemoveItem = (variantId: string) => {
    setCart((prev) => prev.filter((item) => item.productVariantId !== variantId));
  };

  // Punch Order to Kitchen (KOT)
  const handlePunchOrder = async () => {
    if (cart.length === 0) return;

    // 0ms Instant Preview
    const currentCart = [...cart];
    const instantKot = formatKotText({
      orderType: activeTable === 'Takeaway' ? 'TAKEAWAY' : 'DINE_IN',
      tableNumber: activeTable === 'Takeaway' ? undefined : activeTable,
      waiterName: currentUser?.name || 'Waiter',
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      items: currentCart.map((item) => ({
        name: item.productName,
        variantName: item.variantName,
        quantity: item.quantity,
        unitPrice: item.price,
        subtotal: item.price * item.quantity,
        notes: item.notes,
      })),
      subtotal: cartSubtotal,
      discountAmount: 0,
      grandTotal: cartSubtotal,
    });

    // Subsecond trigger: open thermal slip modal instantly!
    setSlipModal({
      isOpen: true,
      initialText: instantKot,
    });

    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setIsSubmitting(true);
    setErrorToast(null);

    try {
      // 1. Create order
      const orderPayload = {
        orderType: activeTable === 'Takeaway' ? 'TAKEAWAY' : 'DINE_IN',
        tableNumber: activeTable === 'Takeaway' ? undefined : activeTable,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        items: currentCart.map((item) => ({
          productVariantId: item.productVariantId,
          quantity: item.quantity,
          modifierIds: [],
          notes: item.notes,
        })),
      };

      const { order } = await api.createOrder(orderPayload);

      // 2. Punch order to trigger Kitchen Token (KOT)
      await api.punchOrder(order.id);

      // 3. Update slip with actual daily token #
      const updatedKot = formatKotText({
        dailyTokenNumber: order.dailyTokenNumber,
        orderType: activeTable === 'Takeaway' ? 'TAKEAWAY' : 'DINE_IN',
        tableNumber: activeTable === 'Takeaway' ? undefined : activeTable,
        waiterName: currentUser?.name || 'Waiter',
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        items: currentCart.map((item) => ({
          name: item.productName,
          variantName: item.variantName,
          quantity: item.quantity,
          unitPrice: item.price,
          subtotal: item.price * item.quantity,
          notes: item.notes,
        })),
        subtotal: cartSubtotal,
        discountAmount: 0,
        grandTotal: cartSubtotal,
      });

      setSlipModal((prev) => ({
        ...prev,
        orderId: order.id,
        initialText: updatedKot,
      }));

      // 4. Toast
      setSuccessToast({
        tokenNumber: order.dailyTokenNumber,
        table: activeTable,
      });
      loadData(); // Re-fetch active orders
      setTimeout(() => setSuccessToast(null), 5000);
    } catch (err: any) {
      setErrorToast(err.message || 'Failed to punch order to kitchen');
      setTimeout(() => setErrorToast(null), 5000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const allProducts = categories.flatMap((c) =>
    c.products.map((p: any) => ({ ...p, categoryName: c.name, categoryId: c.id }))
  );

  const filteredProducts = allProducts.filter(
    (p) => selectedCategoryId === 'ALL' || p.categoryId === selectedCategoryId
  );

  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="h-screen w-screen flex flex-col bg-cafe-bg text-cafe-black select-none font-sans overflow-hidden">
      {/* Waiter Header */}
      <header className="h-14 border-b border-cafe-border bg-cafe-surface px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Fizz & Brew"
            className="w-8 h-8 rounded-full object-contain bg-white border border-cafe-border shadow-xs"
          />
          <div>
            <div className="font-extrabold text-sm leading-tight">Fizz & Brew</div>
            <div className="text-[10px] text-cafe-grey font-bold uppercase tracking-wider">
              Waiter Terminal
            </div>
          </div>
        </div>

        {/* Center Active Orders Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsOpenActiveOrdersModal(true)}
            className="h-8 px-3 rounded-full border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Clock size={13} className="text-cafe-grey" />
            <span>Active Orders ({activeOrders.length})</span>
          </button>
        </div>

        {/* Right Staff Info */}
        <div className="flex items-center gap-2.5">
          <div className="h-8 px-2.5 rounded bg-cafe-black text-cafe-bg text-xs font-semibold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400"></span>
            <span>{currentUser?.name || 'Floor Staff'}</span>
          </div>

          {onSwitchToPOS && (
            <button
              onClick={onSwitchToPOS}
              className="h-8 px-2.5 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-xs font-bold transition-colors cursor-pointer"
            >
              POS Counter
            </button>
          )}

          {onLogout && (
            <button
              onClick={onLogout}
              title="Sign Out"
              className="h-8 w-8 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
            >
              <LogOut size={14} />
            </button>
          )}
        </div>
      </header>

      {/* Success / Error Notification Banners */}
      {successToast && (
        <div className="bg-green-700 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between shadow-md animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>
              KOT Punched Successfully! Kitchen Token #{successToast.tokenNumber} for {successToast.table}
            </span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {errorToast && (
        <div className="bg-red-700 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between shadow-md">
          <span>{errorToast}</span>
          <button onClick={() => setErrorToast(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Table Selector Bar */}
      <div className="bg-cafe-bg px-4 py-2 border-b border-cafe-border flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey mr-1 shrink-0">
          Table:
        </span>
        {tables.map((t) => {
          const hasOrders = activeOrders.some((o) => o.tableNumber === t);
          return (
            <button
              key={t}
              onClick={() => setActiveTable(t)}
              className={`h-8 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                activeTable === t
                  ? 'bg-cafe-black text-cafe-bg shadow-xs'
                  : hasOrders
                  ? 'border border-amber-400 bg-amber-50 text-amber-900'
                  : 'border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-cafe-black'
              }`}
            >
              <span>{t}</span>
              {hasOrders && <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left / Center: Catalog Grid */}
        <div className="flex-1 flex flex-col overflow-hidden border-r border-cafe-border">
          {/* Category Chips Bar */}
          <div className="px-4 py-2.5 bg-cafe-surface border-b border-cafe-border flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
            <button
              onClick={() => setSelectedCategoryId('ALL')}
              className={`h-8 px-3 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategoryId === 'ALL'
                  ? 'bg-cafe-black text-cafe-bg'
                  : 'border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-cafe-grey'
              }`}
            >
              All Items ({allProducts.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`h-8 px-3 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategoryId === cat.id
                    ? 'bg-cafe-black text-cafe-bg'
                    : 'border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-cafe-grey'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Product Cards Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredProducts.map((p) => (
              <div
                key={p.id}
                className={`p-3.5 rounded-xl border bg-cafe-surface transition-all flex flex-col justify-between ${
                  p.isAvailable
                    ? 'border-cafe-border shadow-xs'
                    : 'border-red-200 bg-red-50/40 opacity-60'
                }`}
              >
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cafe-grey block">
                    {p.categoryName}
                  </span>
                  <h4 className="font-extrabold text-sm text-cafe-black leading-snug mt-0.5">
                    {p.name}
                  </h4>
                  {!p.isAvailable && (
                    <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800">
                      Out of Stock
                    </span>
                  )}
                </div>

                {/* Variant Touch Buttons */}
                <div className="mt-3 space-y-1.5">
                  {p.variants &&
                    p.variants.map((v: any) => (
                      <button
                        key={v.id}
                        disabled={!p.isAvailable || !v.isAvailable}
                        onClick={() => handleAddToCart(p, v)}
                        className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                          !p.isAvailable || !v.isAvailable
                            ? 'opacity-40 cursor-not-allowed border-cafe-border bg-cafe-bg'
                            : 'border-cafe-border bg-cafe-bg hover:bg-cafe-black hover:text-cafe-bg active:scale-98'
                        }`}
                      >
                        <span className="font-medium">{v.name}</span>
                        <span className="font-mono">Rs. {Number(v.price).toLocaleString()}</span>
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Sidebar: Active Table Cart */}
        <div className="w-80 md:w-96 flex flex-col bg-cafe-surface shrink-0 shadow-lg">
          {/* Cart Header */}
          <div className="p-3.5 border-b border-cafe-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UtensilsCrossed size={16} className="text-cafe-black" />
              <div>
                <span className="font-black text-sm block">Order for {activeTable}</span>
                <span className="text-[10px] text-cafe-grey font-medium">
                  {cart.length} unique item{cart.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                className="text-xs font-bold text-red-700 hover:text-red-900 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-cafe-grey space-y-2">
                <Coffee size={32} className="opacity-30" />
                <p className="text-xs font-medium">Table cart is empty.</p>
                <p className="text-[11px] text-cafe-grey/80">
                  Tap any item on the left to add to {activeTable}.
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.productVariantId}
                  className="p-2.5 rounded-lg border border-cafe-border bg-cafe-bg flex items-center justify-between gap-2"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-xs truncate">{item.productName}</div>
                    <div className="text-[10px] text-cafe-grey flex items-center gap-1.5 font-mono">
                      <span>{item.variantName}</span>
                      <span>•</span>
                      <span>Rs. {item.price.toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleUpdateQuantity(item.productVariantId, -1)}
                      className="w-7 h-7 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover flex items-center justify-center cursor-pointer active:scale-95"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="w-6 text-center font-bold font-mono text-xs">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => handleUpdateQuantity(item.productVariantId, 1)}
                      className="w-7 h-7 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover flex items-center justify-center cursor-pointer active:scale-95"
                    >
                      <Plus size={12} />
                    </button>
                    <button
                      onClick={() => handleRemoveItem(item.productVariantId)}
                      className="w-7 h-7 rounded text-cafe-grey hover:text-red-700 flex items-center justify-center ml-1 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Bottom / Actions */}
          <div className="p-3.5 border-t border-cafe-border bg-cafe-bg/60 space-y-3">
            {/* Optional Customer Name */}
            <div>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Guest Name (Optional)"
                className="w-full h-8 px-2.5 rounded border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
              />
            </div>

            {/* Bill Subtotal */}
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-cafe-grey uppercase tracking-wider">Estimated Total</span>
              <span className="font-mono font-black text-base">
                Rs. {cartSubtotal.toLocaleString()}
              </span>
            </div>

            {/* Punch to Kitchen Button */}
            <button
              disabled={cart.length === 0 || isSubmitting}
              onClick={handlePunchOrder}
              className={`w-full h-11 rounded-xl text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
                cart.length === 0 || isSubmitting
                  ? 'opacity-40 cursor-not-allowed bg-zinc-300 text-zinc-600'
                  : 'bg-green-700 hover:bg-green-800 text-white active:scale-98'
              }`}
            >
              <Send size={15} />
              <span>{isSubmitting ? 'Punching...' : 'Punch to Kitchen (KOT)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active Orders Modal */}
      {isOpenActiveOrdersModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs select-none">
          <div className="w-full max-w-lg rounded-xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-cafe-border">
              <div className="flex items-center gap-2">
                <Clock size={16} />
                <h3 className="font-extrabold text-sm">Active Orders on Floor ({activeOrders.length})</h3>
              </div>
              <button
                onClick={() => setIsOpenActiveOrdersModal(false)}
                className="w-7 h-7 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {activeOrders.length === 0 ? (
                <div className="py-12 text-center text-cafe-grey text-xs">
                  No active orders on the floor.
                </div>
              ) : (
                activeOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 rounded-lg border border-cafe-border bg-cafe-bg text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm">Token #{ord.dailyTokenNumber}</span>
                        <span className="px-2 py-0.5 rounded font-bold bg-zinc-200 text-zinc-900">
                          {ord.tableNumber || ord.orderType}
                        </span>
                      </div>
                      <span className="font-bold text-amber-700 uppercase tracking-wider text-[10px]">
                        {ord.status}
                      </span>
                    </div>

                    <div className="text-cafe-grey text-[11px]">
                      {ord.items.map((it: any) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {it.quantity}x {it.productVariant.product.name} ({it.productVariant.name})
                          </span>
                          <span className="font-mono">Rs. {Number(it.subtotal).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between pt-1 border-t border-cafe-border/60 font-bold">
                      <span>Total Payable:</span>
                      <span className="font-mono">Rs. {Number(ord.grandTotal).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-cafe-border flex justify-end">
              <button
                onClick={() => setIsOpenActiveOrdersModal(false)}
                className="h-8 px-4 rounded bg-cafe-black text-cafe-bg text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ThermalSlipModal
        isOpen={slipModal.isOpen}
        orderId={slipModal.orderId}
        initialText={slipModal.initialText}
        type="KOT"
        onClose={() => setSlipModal({ isOpen: false })}
      />
    </div>
  );
};

