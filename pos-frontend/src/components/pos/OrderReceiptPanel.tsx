import React from 'react';
import { Minus, Plus, Trash2, FileText, ChevronLeft, X } from 'lucide-react';
import { CartItem } from '../CartSidebar';
import { getProductImage } from '../../services/beveragePlaceholders';

interface OrderReceiptPanelProps {
  receiptNumber?: string | number;
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'ONLINE';
  onToggleOrderType: (type: 'DINE_IN' | 'TAKEAWAY' | 'ONLINE') => void;
  tableNumber: string;
  onChangeTableNumber: (table: string) => void;
  availableTables?: Array<{ id: string; name: string; label: string }>;
  customerName?: string;
  onChangeCustomerName: (name: string) => void;
  items: CartItem[];
  onUpdateQuantity: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  subtotal: number;
  discount: number;
  grandTotal: number;
  onOpenPay: () => void;
  onVoidCart: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const OrderReceiptPanel: React.FC<OrderReceiptPanelProps> = ({
  receiptNumber = '27362',
  orderType,
  onToggleOrderType,
  tableNumber,
  onChangeTableNumber,
  availableTables,
  customerName = '',
  onChangeCustomerName,
  items,
  onUpdateQuantity,
  onRemoveItem,
  subtotal,
  discount,
  grandTotal,
  onOpenPay,
  onVoidCart,
  onToggleCollapse,
}) => {
  return (
    <aside className="w-full lg:w-80 xl:w-96 h-full rounded-3xl bg-white border border-cafe-border p-4 flex flex-col justify-between shrink-0 shadow-sm relative overflow-hidden">
      {/* 1. Receipt Top Header Bar */}
      <div className="pb-3 border-b border-zinc-100">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Toggle Sidebar"
            className="w-8 h-8 rounded-full border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-700 cursor-pointer transition-colors"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="text-center">
            <h3 className="font-extrabold text-sm text-cafe-black">
              Purchase Receipt
            </h3>
            <span className="text-[11px] font-semibold text-zinc-400">
              #{receiptNumber}
            </span>
          </div>

          <button
            type="button"
            onClick={onVoidCart}
            disabled={items.length === 0}
            title="Clear Cart"
            className="w-8 h-8 rounded-full border border-zinc-200 bg-white hover:bg-red-50 hover:text-red-600 flex items-center justify-center text-zinc-500 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 size={15} />
          </button>
        </div>

        {/* 2. Segmented 3-Way Order Type Toggle */}
        <div className="mt-3.5 p-1 rounded-full border border-cafe-border bg-cafe-bg grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => onToggleOrderType('DINE_IN')}
            className={`py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              orderType === 'DINE_IN'
                ? 'bg-cafe-black text-white shadow-xs'
                : 'text-zinc-600 hover:text-cafe-black'
            }`}
          >
            Dine In
          </button>
          <button
            type="button"
            onClick={() => onToggleOrderType('TAKEAWAY')}
            className={`py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              orderType === 'TAKEAWAY'
                ? 'bg-cafe-black text-white shadow-xs'
                : 'text-zinc-600 hover:text-cafe-black'
            }`}
          >
            Take Away
          </button>
          <button
            type="button"
            onClick={() => onToggleOrderType('ONLINE')}
            className={`py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              orderType === 'ONLINE'
                ? 'bg-cafe-black text-white shadow-xs'
                : 'text-zinc-600 hover:text-cafe-black'
            }`}
          >
            Online
          </button>
        </div>

        {/* 3. Customer Name & Table Input Pills */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-full border border-cafe-border bg-white px-3 py-1 flex items-center">
            <input
              type="text"
              placeholder="Customer name"
              value={customerName}
              onChange={(e) => onChangeCustomerName(e.target.value)}
              className="w-full text-xs font-medium text-cafe-black bg-transparent focus:outline-hidden placeholder:text-zinc-400"
            />
          </div>

          <div className="rounded-full border border-cafe-border bg-white px-3 py-1 flex items-center">
            {orderType === 'DINE_IN' ? (
              <select
                value={tableNumber}
                onChange={(e) => onChangeTableNumber(e.target.value)}
                className="w-full text-xs font-medium text-cafe-black bg-transparent focus:outline-hidden cursor-pointer"
              >
                {(availableTables && availableTables.length > 0
                  ? availableTables
                  : [
                      { name: 'T-01', label: 'T-01 (Ground)' },
                      { name: 'T-02', label: 'T-02 (Ground)' },
                      { name: 'T-03', label: 'T-03 (Indoor)' },
                      { name: 'T-04', label: 'T-04 (Indoor)' },
                      { name: 'T-05', label: 'T-05 (Outdoor)' },
                      { name: 'T-06', label: 'T-06 (Balcony)' },
                    ]
                ).map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.label || t.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-zinc-400 font-medium">Counter Pickup</span>
            )}
          </div>
        </div>
      </div>

      {/* 4. Order List Stage */}
      <div className="flex-1 overflow-y-auto py-2 space-y-2.5 min-h-0 scrollbar-none">
        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 px-1">
          <span>Order list</span>
          <span>{items.reduce((s, i) => s + i.quantity, 0)} items</span>
        </div>

        {items.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-zinc-400 text-center p-4">
            <span className="text-sm font-semibold text-zinc-500">Cart is empty</span>
            <span className="text-xs text-zinc-400 mt-1">Tap drinks on the menu to add to receipt</span>
          </div>
        ) : (
          items.map((item, idx) => {
            const itemImg = item.imageUrl || getProductImage(item.productName, item.variantName);

            return (
              <div
                key={`${item.productVariantId}-${idx}`}
                className="p-2.5 rounded-2xl border border-zinc-100 bg-[#FAF9F6] flex items-center justify-between gap-3 shadow-2xs hover:border-zinc-300 transition-colors"
              >
                {/* Left Thumbnail */}
                <div className="w-12 h-12 rounded-xl bg-white border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center p-0.5">
                  <img
                    src={itemImg}
                    alt={item.productName}
                    className="w-full h-full object-cover rounded-lg"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = getProductImage(item.productName, item.variantName);
                    }}
                  />
                </div>

                {/* Center Item Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h5 className="font-extrabold text-xs text-cafe-black leading-tight truncate">
                      {item.productName}
                    </h5>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(idx)}
                      title="Remove item"
                      className="text-zinc-400 hover:text-red-500 p-0.5 rounded cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Rs. {item.unitPrice} × {item.quantity} • <span className="font-semibold text-zinc-700">{item.variantName}</span>
                  </p>

                  {item.notes && (
                    <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-zinc-200/70 text-[9px] font-bold text-zinc-700">
                      <FileText size={9} />
                      <span className="truncate max-w-[120px]">{item.notes}</span>
                    </span>
                  )}
                </div>

                {/* Right Price & Stepper */}
                <div className="flex flex-col items-end justify-between shrink-0 h-12">
                  <span className="font-extrabold text-xs text-cafe-black">
                    Rs. {item.subtotal}
                  </span>

                  {/* Quantity Pill Stepper */}
                  <div className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-1.5 py-0.5 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(idx, -1)}
                      className="w-4 h-4 rounded-full flex items-center justify-center text-zinc-600 hover:text-black cursor-pointer"
                    >
                      <Minus size={10} strokeWidth={2.5} />
                    </button>
                    <span className="text-[11px] font-extrabold px-1 text-cafe-black">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(idx, 1)}
                      className="w-4 h-4 rounded-full flex items-center justify-center text-zinc-600 hover:text-black cursor-pointer"
                    >
                      <Plus size={10} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 5. Payment Details Summary */}
      <div className="pt-3 border-t border-zinc-100 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
          <span>Subtotal</span>
          <span className="font-semibold text-cafe-black">Rs. {subtotal}</span>
        </div>
        {discount > 0 && (
          <div className="flex items-center justify-between text-xs text-red-600 font-medium">
            <span>Discount</span>
            <span>- Rs. {discount}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-sm font-extrabold text-cafe-black pt-1 border-t border-dashed border-zinc-200">
          <span>Total</span>
          <span className="text-base text-cafe-black">Rs. {grandTotal}</span>
        </div>

        {/* 6. Big Rounded Action Button */}
        <button
          type="button"
          disabled={items.length === 0}
          onClick={onOpenPay}
          className="w-full mt-2.5 h-12 rounded-full bg-cafe-black text-white px-5 flex items-center justify-center font-extrabold text-sm shadow-md hover:bg-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          <span className="tracking-tight">
            Print Bill
          </span>
        </button>
      </div>
    </aside>
  );
};
