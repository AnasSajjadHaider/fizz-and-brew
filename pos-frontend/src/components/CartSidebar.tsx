import React from 'react';
import { Plus, Minus, Trash2 } from 'lucide-react';

export interface CartItem {
  id: string;
  existingOrderItemId?: string;
  productVariantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isTaxable?: boolean;
  modifiers: { id: string; name: string; extraPrice: number }[];
  notes?: string;
  imageUrl?: string | null;
  basePrice?: number;
  modifierGroups?: {
    id: string;
    name: string;
    modifiers: { id: string; name: string; extraPrice: number }[];
  }[];
}

interface CartSidebarProps {
  orderType: 'DINE_IN' | 'TAKEAWAY';
  onToggleOrderType: (type: 'DINE_IN' | 'TAKEAWAY') => void;
  tableNumber?: string;
  onChangeTableNumber: (val: string) => void;
  customerName?: string;
  customerPhone?: string;
  items: CartItem[];
  onUpdateQuantity: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  subtotal: number;
  discount: number;
  grandTotal: number;
  onOpenPay: () => void;
  onPunchKOT: () => void;
  onVoidCart: () => void;
}

export const CartSidebar: React.FC<CartSidebarProps> = ({
  orderType,
  onToggleOrderType,
  tableNumber = '',
  onChangeTableNumber,
  customerName,
  customerPhone,
  items,
  onUpdateQuantity,
  onRemoveItem,
  subtotal,
  discount,
  grandTotal,
  onOpenPay,
  onPunchKOT,
  onVoidCart,
}) => {
  return (
    <div className="w-80 md:w-96 h-full border-l border-cafe-border/80 bg-cafe-surface flex flex-col justify-between shrink-0">
      {/* Header Controls */}
      <div className="p-3 border-b border-cafe-border/80 space-y-2">
        {/* Order Type Toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-cafe-border bg-cafe-bg/70">
          <button
            onClick={() => onToggleOrderType('DINE_IN')}
            className={`h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              orderType === 'DINE_IN' ? 'bg-cafe-black text-cafe-bg shadow-2xs' : 'text-cafe-grey hover:text-cafe-black'
            }`}
          >
            Dine-In
          </button>
          <button
            onClick={() => onToggleOrderType('TAKEAWAY')}
            className={`h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              orderType === 'TAKEAWAY' ? 'bg-cafe-black text-cafe-bg shadow-2xs' : 'text-cafe-grey hover:text-cafe-black'
            }`}
          >
            Takeaway
          </button>
        </div>

        {/* Table Number & Customer Badge */}
        <div className="flex items-center gap-2">
          {orderType === 'DINE_IN' && (
            <input
              type="text"
              placeholder="Table #"
              value={tableNumber}
              onChange={(e) => onChangeTableNumber(e.target.value)}
              className="h-8 w-24 px-2.5 border border-cafe-border rounded-xl bg-cafe-bg/50 text-xs font-semibold focus:outline-hidden focus:border-cafe-black"
            />
          )}

          <div className="flex-1 text-right text-xs text-cafe-grey truncate">
            {customerName ? (
              <span className="font-bold text-cafe-black">{customerName}</span>
            ) : customerPhone ? (
              <span className="font-mono tabular-nums">{customerPhone}</span>
            ) : (
              <span>Walk-in</span>
            )}
          </div>
        </div>
      </div>

      {/* Cart Items List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {items.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-cafe-grey font-medium">
            Empty
          </div>
        ) : (
          items.map((item, idx) => (
            <div key={`${item.productVariantId}-${idx}`} className="p-2.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/55 flex flex-col gap-1.5">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-xs leading-tight text-cafe-black truncate">{item.productName}</h4>
                  <span className="text-[11px] text-cafe-grey">{item.variantName}</span>
                </div>
                <span className="font-mono tabular-nums font-bold text-xs text-cafe-black shrink-0">Rs. {item.subtotal}</span>
              </div>

              {/* Quantity Stepper */}
              <div className="flex items-center justify-between pt-1.5 border-t border-cafe-border/60">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onUpdateQuantity(idx, -1)}
                    className="w-6 h-6 rounded-lg border border-cafe-border bg-cafe-surface flex items-center justify-center hover:bg-cafe-hover cursor-pointer transition-colors"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-6 text-center text-xs font-mono tabular-nums font-bold">{item.quantity}</span>
                  <button
                    onClick={() => onUpdateQuantity(idx, 1)}
                    className="w-6 h-6 rounded-lg border border-cafe-border bg-cafe-surface flex items-center justify-center hover:bg-cafe-hover cursor-pointer transition-colors"
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <button
                  onClick={() => onRemoveItem(idx)}
                  className="text-cafe-grey hover:text-red-600 p-1 cursor-pointer transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer & Totals */}
      <div className="p-3.5 border-t border-cafe-border/80 bg-cafe-bg/50 space-y-3">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-cafe-grey">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums font-semibold text-cafe-black">Rs. {subtotal}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-cafe-grey">
              <span>Discount</span>
              <span className="font-mono tabular-nums font-semibold text-cafe-black">-Rs. {discount}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-black text-cafe-black pt-1.5 border-t border-cafe-border/80">
            <span>Total</span>
            <span className="font-mono tabular-nums">Rs. {grandTotal}</span>
          </div>
        </div>

        {/* 1-2 Word Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={onVoidCart}
            disabled={items.length === 0}
            className="h-10 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold disabled:opacity-40 cursor-pointer transition-colors"
          >
            Void
          </button>
          <button
            onClick={onPunchKOT}
            disabled={items.length === 0}
            className="h-10 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold disabled:opacity-40 cursor-pointer transition-colors"
          >
            KOT
          </button>
          <button
            onClick={onOpenPay}
            disabled={items.length === 0}
            className="h-10 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
          >
            Pay
          </button>
        </div>
      </div>
    </div>
  );
};

