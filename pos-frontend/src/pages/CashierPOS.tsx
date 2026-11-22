import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from '../components/Navbar.js';
import { ProductGrid, Category, Product, ProductVariant } from '../components/ProductGrid.js';
import { CartSidebar, CartItem } from '../components/CartSidebar.js';
import { TenderModal } from '../components/TenderModal.js';
import { CustomerModal } from '../components/CustomerModal.js';
import { ShiftModal } from '../components/ShiftModal.js';
import { AdminPasswordModal } from '../components/AdminPasswordModal.js';
import { ThermalSlipModal } from '../components/ThermalSlipModal.js';
import { formatReceiptText, formatKotText } from '../services/receiptFormatter.js';
import { api } from '../services/api.js';
import { displaySync } from '../services/displayChannel.js';
import { useKeyboardNav } from '../hooks/useKeyboardNav.js';

interface CashierPOSProps {
  userRole?: string;
  onOpenAdmin?: () => void;
  onLogout?: () => void;
}

export const CashierPOS: React.FC<CashierPOSProps> = ({ userRole, onOpenAdmin, onLogout }) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY'>('DINE_IN');
  const [tableNumber, setTableNumber] = useState<string>('T-01');
  const [customerName, setCustomerName] = useState<string | undefined>();
  const [customerPhone, setCustomerPhone] = useState<string | undefined>();
  const [activeShift, setActiveShift] = useState<any>(null);
  const [lowStockCount, setLowStockCount] = useState<number>(0);

  // Modals state
  const [isTenderOpen, setIsTenderOpen] = useState(false);
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [isShiftOpen, setIsShiftOpen] = useState(false);
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [slipModal, setSlipModal] = useState<{
    isOpen: boolean;
    orderId?: string;
    type: 'RECEIPT' | 'KOT';
    initialText?: string;
  }>({ isOpen: false, type: 'RECEIPT' });
  const isAnyModalOpen = isTenderOpen || isCustomerOpen || isShiftOpen || isAdminAuthOpen || slipModal.isOpen;

  // Load Menu, Shift, and Low Stock counts
  const loadInitialData = async () => {
    try {
      // 1. Menu
      const menuData = await api.getMenu();
      if (menuData.categories.length > 0) {
        setCategories(menuData.categories);
        setSelectedCategoryId(menuData.categories[0].id);
      }

      // 2. Active Shift
      const shiftData = await api.getActiveShift();
      setActiveShift(shiftData.activeShift);
      if (!shiftData.activeShift) {
        setIsShiftOpen(true); // Prompt to open shift
      }

      // 3. Inventory Low Stock check
      const invData = await api.getInventory();
      const lowCount = invData.ingredients.filter((i: any) => i.isLowStock).length;
      setLowStockCount(lowCount);
    } catch (err) {
      console.error('Failed to load POS data', err);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Sync to Customer Display whenever cart changes
  const subtotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  const discount = 0;
  const grandTotal = subtotal - discount;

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

  const handlePunchKOT = async () => {
    if (cartItems.length === 0) return;

    // 0ms Subsecond Instant Preview
    const instantKot = formatKotText({
      orderType,
      tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
      cashierName: activeShift?.cashierName || 'Cashier',
      items: cartItems.map((i) => ({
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
    });

    const currentCart = [...cartItems];
    setCartItems([]);

    // Open KOT slip preview modal on screen instantly in sub-seconds
    setSlipModal({
      isOpen: true,
      type: 'KOT',
      initialText: instantKot,
    });

    try {
      const res = await api.createOrder({
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
        customerName,
        customerPhone,
        items: currentCart.map((i) => ({
          productVariantId: i.productVariantId,
          quantity: i.quantity,
          modifierIds: i.modifiers.map((m) => m.id),
        })),
      });

      await api.punchOrder(res.order.id);
      setSlipModal((prev) => ({
        ...prev,
        orderId: res.order.id,
      }));
    } catch (err: any) {
      console.error('KOT punch error:', err);
    }
  };

  const handleCompletePayment = async (
    paymentMethod: 'CASH' | 'CARD' | 'SPLIT',
    cashAmount: number,
    cardAmount: number,
    tendered: number
  ) => {
    const changeDue = tendered > cashAmount ? tendered - cashAmount : 0;
    const currentCart = [...cartItems];

    // 0ms Subsecond Instant Preview
    const instantReceipt = formatReceiptText({
      orderType,
      tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
      customerName,
      customerPhone,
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
      paymentMethod,
      amountPaidCash: cashAmount,
      amountPaidCard: cardAmount,
      cashTendered: tendered,
      changeDue,
    });

    // Subsecond trigger (<10ms): Close tender and show thermal slip instantly!
    setIsTenderOpen(false);
    setCartItems([]);
    setSlipModal({
      isOpen: true,
      type: 'RECEIPT',
      initialText: instantReceipt,
    });

    try {
      // 1. Create Order
      const res = await api.createOrder({
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
        customerName,
        customerPhone,
        items: currentCart.map((i) => ({
          productVariantId: i.productVariantId,
          quantity: i.quantity,
          modifierIds: i.modifiers.map((m) => m.id),
        })),
      });

      // 2. Collect Payment
      const paidRes = await api.collectPayment(res.order.id, {
        paymentMethod,
        amountPaidCash: cashAmount,
        amountPaidCard: cardAmount,
        amountPaidDigital: 0,
        cashTendered: tendered,
      });

      // 3. Update slip with official invoice and token number
      const updatedReceipt = formatReceiptText({
        invoiceNumber: paidRes.order.invoiceNumber,
        dailyTokenNumber: paidRes.order.dailyTokenNumber,
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber : undefined,
        customerName,
        customerPhone,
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
        paymentMethod,
        amountPaidCash: cashAmount,
        amountPaidCard: cardAmount,
        cashTendered: tendered,
        changeDue,
      });

      setSlipModal((prev) => ({
        ...prev,
        orderId: res.order.id,
        initialText: updatedReceipt,
      }));

      // 4. Notify Customer Display
      displaySync.send({
        type: 'ORDER_PAID',
        tokenNumber: paidRes.order.dailyTokenNumber,
        changeDue: Number(paidRes.order.changeDue || 0),
        total: grandTotal,
      });

      // Refresh active shift totals
      const updatedShift = await api.getActiveShift();
      setActiveShift(updatedShift.activeShift);
    } catch (err: any) {
      console.error('Payment collection error:', err);
    }
  };

  // Keyboard navigation setup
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

  return (
    <div className="h-screen w-screen flex flex-col bg-cafe-bg overflow-hidden font-sans">
      <Navbar
        cashierName={activeShift?.cashier || 'Cashier'}
        cashierUsername={activeShift?.cashierUsername}
        shiftStatus={activeShift ? 'OPEN' : 'CLOSED'}
        shiftStartTime={activeShift?.startTime}
        shiftTotalSales={activeShift?.totalSales || 0}
        shiftOrdersCount={activeShift?.ordersCount || 0}
        expectedCash={activeShift?.expectedCash || 0}
        lowStockCount={lowStockCount}
        userRole={userRole}
        currentView="POS"
        onToggleView={onOpenAdmin}
        onOpenShiftModal={() => setIsShiftOpen(true)}
        onOpenCustomerModal={() => setIsCustomerOpen(true)}
        onLogout={onLogout}
      />

      <div className="flex-1 flex overflow-hidden">
        <ProductGrid
          categories={categories}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={(id) => {
            setSelectedCategoryId(id);
            setSelectedIndex(0);
          }}
          selectedIndex={selectedIndex}
          onSelectVariant={handleSelectVariant}
        />

        <CartSidebar
          orderType={orderType}
          onToggleOrderType={setOrderType}
          tableNumber={tableNumber}
          onChangeTableNumber={setTableNumber}
          customerName={customerName}
          customerPhone={customerPhone}
          items={cartItems}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          subtotal={subtotal}
          discount={discount}
          grandTotal={grandTotal}
          onOpenPay={() => setIsTenderOpen(true)}
          onPunchKOT={handlePunchKOT}
          onVoidCart={() => setIsAdminAuthOpen(true)}
        />
      </div>

      {/* Modals */}
      <TenderModal
        isOpen={isTenderOpen}
        grandTotal={grandTotal}
        onClose={() => setIsTenderOpen(false)}
        onCompletePayment={handleCompletePayment}
      />

      <CustomerModal
        isOpen={isCustomerOpen}
        initialName={customerName}
        initialPhone={customerPhone}
        onClose={() => setIsCustomerOpen(false)}
        onSave={(name, phone) => {
          setCustomerName(name);
          setCustomerPhone(phone);
          setIsCustomerOpen(false);
        }}
      />

      <ShiftModal
        isOpen={isShiftOpen}
        activeShift={activeShift}
        onClose={() => setIsShiftOpen(false)}
        onOpenShift={async (openingFloat) => {
          const res = await api.openShift({ openingFloat });
          setActiveShift(res.shift);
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

      <ThermalSlipModal
        isOpen={slipModal.isOpen}
        orderId={slipModal.orderId}
        type={slipModal.type}
        initialText={slipModal.initialText}
        onClose={() => setSlipModal({ isOpen: false, type: 'RECEIPT' })}
      />
    </div>
  );
};

