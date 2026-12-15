import React from 'react';
import { Minus, Plus, Trash2, FileText, ChevronLeft, X, Pencil } from 'lucide-react';
import { CartItem } from '../CartSidebar';
import { getProductImage } from '../../services/beveragePlaceholders';

export interface ActiveCouponOption {
  id: string;
  name: string;
  code?: string | null;
  type: 'PERCENTAGE' | 'FIXED_AMOUNT';
  value: number;
  minOrderAmount: number;
}

export type CartDiscountMode = 'NONE' | 'COUPON' | 'PERCENTAGE' | 'FIXED_AMOUNT';

interface OrderReceiptPanelProps {
  receiptNumber?: string | number;
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'ONLINE';
  onToggleOrderType: (type: 'DINE_IN' | 'TAKEAWAY' | 'ONLINE') => void;
  tableNumber: string;
  onChangeTableNumber: (table: string) => void;
  availableTables?: Array<{ id: string; name: string; label: string }>;
  customerName?: string;
  onChangeCustomerName: (name: string) => void;
  customerPhone?: string;
  onChangeCustomerPhone?: (phone: string) => void;
  loyaltyInfo?: {
    loyaltyPoints: number;
    targetOrders: number;
    isRewardOrder: boolean;
    prizeName: string;
  } | null;
  customerSuggestions?: Array<{
    id: string;
    name: string | null;
    phone: string | null;
    loyaltyPoints: number;
  }>;
  loyaltyTarget?: number;
  onSelectCustomerSuggestion?: (cust: {
    id: string;
    name: string | null;
    phone: string | null;
    loyaltyPoints: number;
  }) => void;
  items: CartItem[];
  onUpdateQuantity: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onToggleModifier?: (index: number, modifier: { id: string; name: string; extraPrice: number }) => void;
  subtotal: number;
  discount: number;
  taxableNetAmount?: number;
  hasNonTaxableItems?: boolean;
  taxRate?: number;
  taxAmount?: number;
  grandTotal: number;
  activeCoupons?: ActiveCouponOption[];
  discountMode?: CartDiscountMode;
  selectedCouponId?: string;
  manualDiscountValue?: string;
  onChangeDiscountMode?: (mode: CartDiscountMode) => void;
  onSelectCoupon?: (couponId: string) => void;
  onChangeManualDiscount?: (val: string) => void;
  onClearDiscount?: () => void;
  onOpenPay: () => void;
  primaryActionLabel?: string;
  onPunchKOT?: () => void;
  onVoidCart: () => void;
  editMode?: 'ADD' | 'EDIT' | null;
  onCancelEdit?: () => void;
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
  customerPhone = '',
  onChangeCustomerPhone,
  loyaltyInfo,
  customerSuggestions = [],
  loyaltyTarget = 5,
  onSelectCustomerSuggestion,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onToggleModifier,
  subtotal,
  discount,
  taxableNetAmount,
  hasNonTaxableItems = false,
  taxRate = 0,
  taxAmount = 0,
  grandTotal,
  activeCoupons = [],
  discountMode = 'NONE',
  selectedCouponId = '',
  manualDiscountValue = '',
  onChangeDiscountMode,
  onSelectCoupon,
  onChangeManualDiscount,
  onClearDiscount,
  onOpenPay,
  primaryActionLabel = 'Pay',
  onPunchKOT,
  onVoidCart,
  editMode = null,
  onCancelEdit,
  onToggleCollapse,
}) => {
  const isEditing = editMode === 'EDIT';
  return (
    <aside className={`w-full lg:w-80 xl:w-96 h-full rounded-2xl p-4 flex flex-col justify-between shrink-0 shadow-sm relative overflow-hidden transition-colors ${
      isEditing
        ? 'bg-orange-50/90 border-2 border-orange-400'
        : 'bg-cafe-surface border border-cafe-border/90'
    }`}>
      {isEditing && (
        <div className="mb-3 -mx-4 -mt-4 px-4 py-2.5 bg-orange-500 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Pencil size={15} strokeWidth={2.5} />
            <div>
              <div className="text-xs font-black uppercase tracking-wider leading-tight">
                EDIT MODE
              </div>
              <div className="text-[11px] font-semibold opacity-95">
                Editing Order #{receiptNumber}
              </div>
            </div>
          </div>
          {onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[11px] font-bold cursor-pointer transition-colors"
            >
              Cancel
            </button>
          )}
        </div>
      )}
      {/* 1. Receipt Top Header Bar */}
      <div className="pb-3 border-b border-cafe-border/70">
        <div className="flex items-center justify-between">
          {onToggleCollapse ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Close"
              className="w-8 h-8 rounded-xl border border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
          ) : (
            <div className="w-8 h-8" />
          )}

          <div className="text-center">
            <h3 className="font-black text-sm tracking-tight text-cafe-black">
              Receipt
            </h3>
            <span className="text-[11px] font-mono tabular-nums font-bold text-cafe-grey">
              #{receiptNumber}
            </span>
          </div>

          <button
            type="button"
            onClick={onVoidCart}
            disabled={items.length === 0}
            title="Clear"
            className="w-8 h-8 rounded-xl border border-cafe-border bg-cafe-bg/60 hover:bg-red-50 hover:text-red-600 hover:border-red-200 flex items-center justify-center text-cafe-grey cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>

        {/* 2. Segmented 3-Way Order Type Toggle */}
        <div className="mt-3 p-1 rounded-xl border border-cafe-border bg-cafe-bg/70 grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => onToggleOrderType('DINE_IN')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              orderType === 'DINE_IN'
                ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                : 'text-cafe-grey hover:text-cafe-black'
            }`}
          >
            Dine In
          </button>
          <button
            type="button"
            onClick={() => onToggleOrderType('TAKEAWAY')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              orderType === 'TAKEAWAY'
                ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                : 'text-cafe-grey hover:text-cafe-black'
            }`}
          >
            Take Away
          </button>
          <button
            type="button"
            onClick={() => onToggleOrderType('ONLINE')}
            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              orderType === 'ONLINE'
                ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                : 'text-cafe-grey hover:text-cafe-black'
            }`}
          >
            Online
          </button>
        </div>

        {/* 3. Customer Phone, Name & Table Input Pills */}
        <div className="mt-2.5 space-y-2 relative">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-cafe-border bg-cafe-bg/45 px-3 py-1.5 flex items-center gap-1 focus-within:border-cafe-black transition-colors">
              <input
                type="tel"
                placeholder="Phone #"
                value={customerPhone}
                onChange={(e) => onChangeCustomerPhone?.(e.target.value)}
                className="w-full text-xs font-mono tabular-nums font-medium text-cafe-black bg-transparent focus:outline-hidden placeholder:text-cafe-grey/70"
              />
              {loyaltyInfo && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums font-black shrink-0 ${
                    loyaltyInfo.isRewardOrder
                      ? 'bg-cafe-black text-cafe-bg'
                      : 'bg-cafe-surface text-cafe-black border border-cafe-border'
                  }`}
                >
                  {loyaltyInfo.isRewardOrder
                    ? 'Reward!'
                    : `${loyaltyInfo.loyaltyPoints}/${loyaltyInfo.targetOrders}`}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-cafe-border bg-cafe-bg/45 px-3 py-1.5 flex items-center focus-within:border-cafe-black transition-colors">
              <input
                type="text"
                placeholder="Name"
                value={customerName}
                onChange={(e) => onChangeCustomerName(e.target.value)}
                className="w-full text-xs font-medium text-cafe-black bg-transparent focus:outline-hidden placeholder:text-cafe-grey/70"
              />
            </div>
          </div>

          {customerSuggestions.length > 0 && onSelectCustomerSuggestion && (
            <div className="absolute left-0 right-0 top-9 z-30 rounded-xl border border-cafe-border bg-cafe-surface shadow-lg overflow-hidden max-h-40 overflow-y-auto divide-y divide-cafe-border/60">
              {customerSuggestions.map((cust) => (
                <button
                  key={cust.id}
                  type="button"
                  onClick={() => onSelectCustomerSuggestion(cust)}
                  className="w-full px-3 py-2 text-left hover:bg-cafe-bg/70 flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <span className="font-bold text-cafe-black truncate">
                    {cust.name || 'Customer'}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-cafe-grey shrink-0">
                    {cust.phone} · {cust.loyaltyPoints}/{loyaltyTarget}
                  </span>
                </button>
              ))}
            </div>
          )}

          {orderType === 'DINE_IN' && (
            <div className="rounded-xl border border-cafe-border bg-cafe-bg/45 px-3 py-1.5 flex items-center focus-within:border-cafe-black transition-colors">
              <select
                value={tableNumber}
                onChange={(e) => onChangeTableNumber(e.target.value)}
                className="w-full text-xs font-semibold text-cafe-black bg-transparent focus:outline-hidden cursor-pointer"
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
            </div>
          )}
        </div>
      </div>

      {/* 4. Order List Stage */}
      <div className="flex-1 overflow-y-auto py-2.5 space-y-2 min-h-0 scrollbar-none">
        <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey px-0.5">
          <span>Items</span>
          <span className="tabular-nums">{items.reduce((s, i) => s + i.quantity, 0)}</span>
        </div>

        {items.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-cafe-grey text-center p-4">
            <span className="text-xs font-semibold">Cart empty</span>
          </div>
        ) : (
          items.map((item, idx) => {
            const itemImg = item.imageUrl || getProductImage(item.productName, item.variantName);

            return (
              <div
                key={`${item.productVariantId}-${idx}`}
                className="p-2.5 rounded-xl border border-cafe-border/75 bg-cafe-bg/45 flex items-center justify-between gap-2.5 hover:border-cafe-black/35 transition-colors"
              >
                {/* Left Thumbnail */}
                <div className="w-11 h-11 rounded-xl bg-cafe-surface border border-cafe-border/80 overflow-hidden shrink-0 flex items-center justify-center p-0.5">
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
                      title="Remove"
                      className="text-cafe-grey hover:text-red-500 p-0.5 rounded cursor-pointer transition-colors"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <p className="text-[11px] text-cafe-grey tabular-nums mt-0.5 flex items-center flex-wrap gap-1">
                    <span>
                      Rs. {item.unitPrice} × {item.quantity} · <span className="font-semibold text-cafe-black">{item.variantName}</span>
                    </span>
                    {item.isTaxable === false && (
                      <span className="inline-flex items-center px-1.5 py-0.2 rounded border border-cafe-border bg-cafe-surface text-[9px] font-bold text-cafe-grey uppercase tracking-wider">
                        No Tax
                      </span>
                    )}
                  </p>

                  {item.notes && (
                    <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-md bg-cafe-surface border border-cafe-border/60 text-[9px] font-bold text-cafe-mocha">
                      <FileText size={9} />
                      <span className="truncate max-w-[120px]">{item.notes}</span>
                    </span>
                  )}

                  {onToggleModifier && item.modifierGroups && item.modifierGroups.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {item.modifierGroups.flatMap((mg) =>
                        mg.modifiers.map((mod) => {
                          const isSelected = item.modifiers.some((m) => m.id === mod.id);
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              onClick={() => onToggleModifier(idx, mod)}
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-500/15 border-amber-500 text-amber-800'
                                  : 'bg-cafe-surface border-cafe-border/70 text-cafe-grey hover:text-cafe-black hover:border-cafe-black/40'
                              }`}
                            >
                              {isSelected ? '✓ ' : '+ '}
                              {mod.name} (+Rs.{mod.extraPrice})
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Right Price & Stepper */}
                <div className="flex flex-col items-end justify-between shrink-0 h-11">
                  <span className="font-mono tabular-nums font-extrabold text-xs text-cafe-black">
                    Rs. {item.subtotal}
                  </span>

                  {/* Quantity Pill Stepper */}
                  <div className="flex items-center gap-1 rounded-lg border border-cafe-border bg-cafe-surface px-1 py-0.5">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(idx, -1)}
                      className="w-4 h-4 rounded flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
                    >
                      <Minus size={10} strokeWidth={2.5} />
                    </button>
                    <span className="text-[11px] font-mono tabular-nums font-extrabold px-1 text-cafe-black">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(idx, 1)}
                      className="w-4 h-4 rounded flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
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
      <div className="pt-3 border-t border-cafe-border/70 space-y-1.5">
        {items.length > 0 && onChangeDiscountMode && !isEditing && (
          <div className="pb-2 space-y-1.5">
            <div className="flex items-center gap-1">
              <div className="flex-1 grid grid-cols-3 gap-1 p-0.5 rounded-xl border border-cafe-border bg-cafe-bg/70 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => onChangeDiscountMode(discountMode === 'COUPON' ? 'NONE' : 'COUPON')}
                  className={`py-1 rounded-lg cursor-pointer transition-colors ${
                    discountMode === 'COUPON' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                  }`}
                >
                  Coupon
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDiscountMode(discountMode === 'PERCENTAGE' ? 'NONE' : 'PERCENTAGE')}
                  className={`py-1 rounded-lg cursor-pointer transition-colors ${
                    discountMode === 'PERCENTAGE' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                  }`}
                >
                  % Off
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDiscountMode(discountMode === 'FIXED_AMOUNT' ? 'NONE' : 'FIXED_AMOUNT')}
                  className={`py-1 rounded-lg cursor-pointer transition-colors ${
                    discountMode === 'FIXED_AMOUNT' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                  }`}
                >
                  Flat Rs
                </button>
              </div>
              {discountMode !== 'NONE' && onClearDiscount && (
                <button
                  type="button"
                  onClick={onClearDiscount}
                  title="Clear"
                  className="w-7 h-7 rounded-xl border border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey cursor-pointer shrink-0"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {discountMode === 'COUPON' && (
              <select
                value={selectedCouponId}
                onChange={(e) => onSelectCoupon?.(e.target.value)}
                className="w-full h-8 px-3 rounded-xl border border-cafe-border bg-cafe-bg/50 text-xs font-semibold text-cafe-black focus:outline-hidden cursor-pointer"
              >
                <option value="">Coupon</option>
                {activeCoupons.map((c) => {
                  const disabled = c.minOrderAmount > 0 && subtotal < c.minOrderAmount;
                  const label =
                    c.type === 'PERCENTAGE' ? `${c.name} (${c.value}%)` : `${c.name} (Rs. ${c.value})`;
                  return (
                    <option key={c.id} value={c.id} disabled={disabled}>
                      {disabled ? `${label} — Min ${c.minOrderAmount}` : label}
                    </option>
                  );
                })}
              </select>
            )}

            {(discountMode === 'PERCENTAGE' || discountMode === 'FIXED_AMOUNT') && (
              <div className="flex items-center gap-1.5 rounded-xl border border-cafe-border bg-cafe-bg/50 px-3 h-8">
                <span className="text-xs font-bold text-cafe-grey">
                  {discountMode === 'PERCENTAGE' ? '%' : 'Rs.'}
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  max={discountMode === 'PERCENTAGE' ? '100' : undefined}
                  placeholder={discountMode === 'PERCENTAGE' ? '10' : '100'}
                  value={manualDiscountValue}
                  onChange={(e) => onChangeManualDiscount?.(e.target.value)}
                  className="w-full text-xs font-mono tabular-nums font-bold text-cafe-black bg-transparent focus:outline-hidden"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-cafe-grey font-medium">
          <span>Subtotal</span>
          <span className="font-mono tabular-nums font-semibold text-cafe-black">Rs. {subtotal}</span>
        </div>
        {discount > 0 && (
          <div className="flex items-center justify-between text-xs text-red-600 font-medium">
            <span>Discount</span>
            <span className="font-mono tabular-nums">- Rs. {discount}</span>
          </div>
        )}
        {hasNonTaxableItems && taxableNetAmount !== undefined && (
          <div className="flex items-center justify-between text-xs text-cafe-grey font-medium">
            <span>Taxable</span>
            <span className="font-mono tabular-nums font-semibold text-cafe-black">Rs. {taxableNetAmount}</span>
          </div>
        )}
        {taxAmount > 0 && (
          <div className="flex items-center justify-between text-xs text-cafe-grey font-medium">
            <span>Tax ({taxRate}%)</span>
            <span className="font-mono tabular-nums font-semibold text-cafe-black">Rs. {taxAmount}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-sm font-black text-cafe-black pt-1.5 border-t border-dashed border-cafe-border">
          <span>Total</span>
          <span className="text-base font-mono tabular-nums text-cafe-black">Rs. {grandTotal}</span>
        </div>

        {/* 6. Touch-Friendly Action Buttons */}
        <div className={`mt-2 ${onPunchKOT && !isEditing ? 'grid grid-cols-[auto_1fr] gap-2' : ''}`}>
          {onPunchKOT && (
            <button
              type="button"
              disabled={items.length === 0}
              onClick={onPunchKOT}
              className={
                isEditing
                  ? 'w-full h-11 rounded-xl bg-orange-600 hover:bg-orange-700 text-white px-5 font-extrabold text-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs'
                  : 'h-11 px-4 rounded-xl border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-cafe-black font-extrabold text-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all'
              }
            >
              {isEditing ? 'Save Changes (KOT)' : 'Punch KOT'}
            </button>
          )}
          {!isEditing && (
            <button
              type="button"
              disabled={items.length === 0}
              onClick={onOpenPay}
              className="w-full h-11 rounded-xl bg-cafe-black text-cafe-bg px-5 flex items-center justify-center font-extrabold text-sm hover:bg-cafe-mocha cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              <span className="tracking-tight">
                {primaryActionLabel}
              </span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
