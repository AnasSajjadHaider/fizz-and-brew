import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Trash2, ShoppingCart, AlertCircle, Lock, FileDown } from 'lucide-react';
import { api } from '../../services/api';
import {
  adminApi,
  VendorAccountItem,
  VendorPaymentMethodType,
} from '../../services/adminApi';
import { downloadPurchaseBillPdf } from '../../services/purchaseBillPdf';

interface IngredientOption {
  id: string;
  name: string;
  sku: string;
  unit: string;
  currentStock: number;
  costPerUnit: number;
  supplierId?: string | null;
}

interface PurchaseLineDraft {
  key: string;
  ingredientId: string;
  quantity: string;
  unitMode: 'BASE' | 'BULK' | 'PACK';
  packName: string;
  packSizeInBase: string;
  pricingMode: 'PER_UNIT' | 'LINE_TOTAL';
  priceInput: string;
}

interface PurchaseInvoiceModalProps {
  isOpen: boolean;
  vendors: VendorAccountItem[];
  initialVendorId?: string;
  onClose: () => void;
  onSaved: () => void;
}

function makeKey(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const round4 = (v: number) => Math.round((v + Number.EPSILON) * 10000) / 10000;

export const PurchaseInvoiceModal: React.FC<PurchaseInvoiceModalProps> = ({
  isOpen,
  vendors,
  initialVendorId,
  onClose,
  onSaved,
}) => {
  const [ingredients, setIngredients] = useState<IngredientOption[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState('PUR-AUTO');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [otherCharges, setOtherCharges] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMode, setPaymentMode] = useState<'UNPAID' | VendorPaymentMethodType>('UNPAID');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [lines, setLines] = useState<PurchaseLineDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const wasOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    setError('');
    setSupplierId(initialVendorId || vendors[0]?.id || '');
    setNextInvoiceNumber('PUR-AUTO');
    setInvoiceDate(toLocalDateTimeInput(new Date()));
    setDiscountAmount('');
    setOtherCharges('');
    setNotes('');
    setPaymentMode('UNPAID');
    setPaidAmount('');
    setPaymentRef('');
    setIdempotencyKey(`pur-${makeKey()}`);
    setLoading(true);

    Promise.all([
      api.getInventory(),
      adminApi.getNextPurchaseNumber().catch(() => ({ nextInvoiceNumber: 'PUR-AUTO' })),
    ])
      .then(([res, nextRes]) => {
        setNextInvoiceNumber(nextRes.nextInvoiceNumber || 'PUR-AUTO');
        const list: IngredientOption[] = res.ingredients || [];
        setIngredients(list);
        const preferred =
          (initialVendorId && list.find((i) => i.supplierId === initialVendorId)) || list[0];
        if (preferred) {
          const canBulk = preferred.unit === 'g' || preferred.unit === 'ml';
          setLines([
            {
              key: makeKey(),
              ingredientId: preferred.id,
              quantity: '1',
              unitMode: canBulk ? 'BULK' : 'BASE',
              packName: 'Carton',
              packSizeInBase: canBulk ? '1000' : '1',
              pricingMode: 'PER_UNIT',
              priceInput: preferred.costPerUnit
                ? String(round2(preferred.costPerUnit * (canBulk ? 1000 : 1)))
                : '',
            },
          ]);
        } else {
          setLines([]);
        }
      })
      .catch((err: any) => setError(err.message || 'Failed to load inventory items'))
      .finally(() => setLoading(false));
  }, [isOpen, initialVendorId, vendors]);

  const ingMap = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);

  const computedLines = useMemo(() => {
    return lines.map((line) => {
      const ing = ingMap.get(line.ingredientId);
      const baseUnit = ing?.unit || 'unit';
      const canBulk = baseUnit === 'g' || baseUnit === 'ml';
      const bulkUnit = baseUnit === 'g' ? 'kg' : 'L';

      let unitLabel = baseUnit;
      let unitMultiplier = 1;
      if (line.unitMode === 'BULK' && canBulk) {
        unitLabel = bulkUnit;
        unitMultiplier = 1000;
      } else if (line.unitMode === 'PACK') {
        unitLabel = line.packName.trim() || 'Pack';
        const rawMult = Number(line.packSizeInBase);
        unitMultiplier = Number.isFinite(rawMult) ? rawMult : 0;
      }

      const qty = Number(line.quantity) || 0;
      const price = Number(line.priceInput) || 0;
      const safeMultiplier = unitMultiplier > 0 ? unitMultiplier : 0;
      const baseQty = round4(Math.max(0, qty) * safeMultiplier);
      const lineTotal =
        line.pricingMode === 'LINE_TOTAL' ? round2(price) : round2(qty * price);
      const costPerBaseUnit = baseQty > 0 ? round4(lineTotal / baseQty) : 0;

      return {
        ...line,
        ing,
        baseUnit,
        canBulk,
        bulkUnit,
        unitLabel,
        unitMultiplier,
        qty,
        price,
        baseQty,
        lineTotal,
        costPerBaseUnit,
      };
    });
  }, [lines, ingMap]);

  const subtotal = useMemo(
    () => round2(computedLines.reduce((sum, l) => sum + l.lineTotal, 0)),
    [computedLines]
  );
  const disc = round2(Math.max(0, Number(discountAmount) || 0));
  const charges = round2(Math.max(0, Number(otherCharges) || 0));
  const totalAmount = round2(Math.max(0, subtotal - disc + charges));

  const narrationPreview = useMemo(() => {
    const valid = computedLines.filter((l) => l.ing && l.qty > 0);
    if (valid.length === 0) return 'Add items to preview auto-generated ledger narration...';
    const itemsText = valid
      .slice(0, 2)
      .map((l) => `${l.ing!.name} ${l.qty} ${l.unitLabel}`)
      .join(', ');
    const extra = valid.length > 2 ? ` +${valid.length - 2} more` : '';
    const paid = paymentMode === 'UNPAID' ? 0 : round2(Number(paidAmount) || 0);
    const paySuffix =
      paid > 0
        ? ` (+ Auto Payment Rs. ${paid.toLocaleString()} via ${paymentMode.replace('_', ' ')})`
        : '';
    return `Bill #${nextInvoiceNumber} · ${itemsText}${extra} · Credit${paySuffix}`;
  }, [computedLines, nextInvoiceNumber, paymentMode, paidAmount]);

  if (!isOpen) return null;

  const handleAddLine = () => {
    const nextIng =
      ingredients.find((i) => i.supplierId === supplierId && !lines.some((l) => l.ingredientId === i.id)) ||
      ingredients.find((i) => !lines.some((l) => l.ingredientId === i.id)) ||
      ingredients[0];
    if (!nextIng) return;
    const canBulk = nextIng.unit === 'g' || nextIng.unit === 'ml';
    setLines((prev) => [
      ...prev,
      {
        key: makeKey(),
        ingredientId: nextIng.id,
        quantity: '1',
        unitMode: canBulk ? 'BULK' : 'BASE',
        packName: 'Carton',
        packSizeInBase: canBulk ? '1000' : '1',
        pricingMode: 'PER_UNIT',
        priceInput: nextIng.costPerUnit
          ? String(round2(nextIng.costPerUnit * (canBulk ? 1000 : 1)))
          : '',
      },
    ]);
  };

  const updateLine = (key: string, patch: Partial<PurchaseLineDraft>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const submitBill = async (downloadPdfAfterPost: boolean) => {
    setError('');

    if (!supplierId) {
      setError('Select a vendor.');
      return;
    }
    if (computedLines.length === 0) {
      setError('Add at least one item.');
      return;
    }

    for (const l of computedLines) {
      if (!l.ing) {
        setError('Every row must have a valid inventory item.');
        return;
      }
      if (l.qty <= 0) {
        setError(`Enter a positive quantity for ${l.ing.name}.`);
        return;
      }
      if (l.unitMultiplier <= 0) {
        setError(`Pack multiplier must be > 0 for ${l.ing.name}.`);
        return;
      }
      if (l.price < 0) {
        setError(`Price cannot be negative for ${l.ing.name}.`);
        return;
      }
    }

    const paid = paymentMode === 'UNPAID' ? 0 : round2(Number(paidAmount) || 0);
    if (paymentMode !== 'UNPAID' && paid <= 0) {
      setError('Enter paid amount or switch payment to Unpaid (Credit).');
      return;
    }

    try {
      setSaving(true);
      const res = await adminApi.createPurchaseInvoice({
        supplierId,
        invoiceDate: invoiceDate ? new Date(invoiceDate).toISOString() : undefined,
        discountAmount: disc,
        otherCharges: charges,
        paidAmount: paid,
        ...(paid > 0 && paymentMode !== 'UNPAID' ? { paymentMethod: paymentMode } : {}),
        paymentReferenceNo: paymentRef.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey,
        items: computedLines.map((l) => ({
          ingredientId: l.ingredientId,
          quantity: l.qty,
          unitLabel: l.unitLabel,
          unitMultiplier: l.unitMultiplier,
          pricingMode: l.pricingMode,
          priceInput: l.price,
        })),
      });
      onSaved();
      onClose();
      if (downloadPdfAfterPost && res.invoice) {
        downloadPurchaseBillPdf(res.invoice);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to record purchase bill');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitBill(false);
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] !mt-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-cafe-border bg-cafe-surface shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-cafe-border/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <ShoppingCart size={16} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">New Purchase Bill</h3>
            <span
              title="Auto-assigned sequentially by the system upon posting"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 font-mono text-[11px] font-extrabold text-emerald-800 select-none"
            >
              <Lock size={10} />
              <span>{nextInvoiceNumber} · AUTO</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 font-semibold flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Vendor & Date */}
          <div className="p-3.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/35 space-y-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
              1. Vendor &amp; Date
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                  Vendor *
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  required
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
                >
                  <option value="" disabled>Select vendor</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                  Bill Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface font-mono text-[11px] font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
                />
              </div>
            </div>
          </div>

          {/* 2. Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
                2. Items Purchased ({lines.length})
              </span>
              <button
                type="button"
                onClick={handleAddLine}
                disabled={loading || ingredients.length === 0}
                className="h-7 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus size={12} />
                <span>Add Item</span>
              </button>
            </div>

            {loading ? (
              <div className="p-6 text-center text-cafe-grey">Loading inventory items...</div>
            ) : (
              <div className="space-y-2.5">
                {computedLines.map((line) => (
                  <div
                    key={line.key}
                    className="p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/40 space-y-2.5"
                  >
                    <div className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-12 sm:col-span-4">
                        <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                          Item
                        </label>
                        <select
                          value={line.ingredientId}
                          onChange={(e) => {
                            const next = ingMap.get(e.target.value);
                            const nextBulk = next?.unit === 'g' || next?.unit === 'ml';
                            updateLine(line.key, {
                              ingredientId: e.target.value,
                              unitMode: nextBulk ? 'BULK' : 'BASE',
                              packSizeInBase: nextBulk ? '1000' : '1',
                            });
                          }}
                          className="w-full h-9 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
                        >
                          {ingredients.map((ing) => (
                            <option key={ing.id} value={ing.id}>
                              {ing.name} ({ing.unit})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                          Qty
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0.0001"
                          required
                          value={line.quantity}
                          onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                          className="w-full h-9 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
                        />
                      </div>

                      <div className="col-span-8 sm:col-span-3">
                        <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                          Purchase Unit
                        </label>
                        <select
                          value={line.unitMode}
                          onChange={(e) =>
                            updateLine(line.key, { unitMode: e.target.value as 'BASE' | 'BULK' | 'PACK' })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-semibold focus:outline-hidden focus:border-cafe-black"
                        >
                          <option value="BASE">Base ({line.baseUnit})</option>
                          {line.canBulk && (
                            <option value="BULK">Bulk ({line.bulkUnit} = 1000 {line.baseUnit})</option>
                          )}
                          <option value="PACK">Custom Pack / Carton</option>
                        </select>
                      </div>

                      <div className={lines.length > 1 ? 'col-span-10 sm:col-span-2' : 'col-span-12 sm:col-span-3'}>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey">
                            {line.pricingMode === 'LINE_TOTAL' ? 'Line Total' : `Rate/${line.unitLabel}`}
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateLine(line.key, {
                                pricingMode: line.pricingMode === 'PER_UNIT' ? 'LINE_TOTAL' : 'PER_UNIT',
                              })
                            }
                            className="text-[9px] font-bold text-cafe-mocha hover:underline cursor-pointer"
                          >
                            {line.pricingMode === 'PER_UNIT' ? 'Use Total' : 'Use Rate'}
                          </button>
                        </div>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          placeholder="Rs."
                          value={line.priceInput}
                          onChange={(e) => updateLine(line.key, { priceInput: e.target.value })}
                          className="w-full h-9 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
                        />
                      </div>

                      {lines.length > 1 && (
                        <div className="col-span-2 sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((x) => x.key !== line.key))}
                            className="w-9 h-9 rounded-lg border border-cafe-border bg-cafe-surface hover:bg-red-50 text-cafe-grey hover:text-red-600 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>

                    {line.unitMode === 'PACK' && (
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-cafe-border/50">
                        <div>
                          <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                            Pack Label
                          </label>
                          <input
                            type="text"
                            value={line.packName}
                            onChange={(e) => updateLine(line.key, { packName: e.target.value })}
                            placeholder="Carton, Bag, Box..."
                            className="w-full h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface text-[11px] font-semibold focus:outline-hidden focus:border-cafe-black"
                          />
                        </div>
                        <div>
                          <label className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                            1 {line.packName || 'Pack'} = ({line.baseUnit})
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0.0001"
                            value={line.packSizeInBase}
                            onChange={(e) => updateLine(line.key, { packSizeInBase: e.target.value })}
                            placeholder={`e.g. 12000 ${line.baseUnit}`}
                            className="w-full h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-mono text-[11px] font-bold focus:outline-hidden focus:border-cafe-black"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between text-[11px] text-cafe-grey pt-1">
                      <span className="font-mono tabular-nums">
                        Stock added: <strong className="text-cafe-black">+{line.baseQty.toLocaleString()} {line.baseUnit}</strong>
                        {line.costPerBaseUnit > 0 && ` @ Rs. ${line.costPerBaseUnit} / ${line.baseUnit}`}
                      </span>
                      <span className="font-mono tabular-nums font-extrabold text-cafe-black">
                        Line: Rs. {line.lineTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Adjustments & Total Bill */}
          <div className="p-3.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/35 space-y-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
              3. Adjustments &amp; Total Bill
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label className="text-[9px] font-bold uppercase text-cafe-grey block mb-1">Discount Rs.</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  placeholder="0"
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
                />
              </div>
              <div>
                <label className="text-[9px] font-bold uppercase text-cafe-grey block mb-1">Delivery / Other Rs.</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(e.target.value)}
                  placeholder="0"
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
                />
              </div>
              <div className="h-9 px-3 rounded-lg border border-cafe-black/25 bg-cafe-surface flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-cafe-grey">Total Bill</span>
                <span className="font-mono tabular-nums text-sm font-black text-cafe-black">
                  Rs. {totalAmount.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* 4. Payment Now (Optional) */}
          <div className="p-3.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/35 space-y-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
              4. Payment Now (Optional)
            </div>
            <div className={`grid grid-cols-1 ${paymentMode !== 'UNPAID' ? 'sm:grid-cols-3' : ''} gap-2.5`}>
              <div>
                <label className="text-[9px] font-bold uppercase text-cafe-grey block mb-1">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => {
                    const val = e.target.value as 'UNPAID' | VendorPaymentMethodType;
                    setPaymentMode(val);
                    if (val !== 'UNPAID' && !paidAmount && totalAmount > 0) {
                      setPaidAmount(String(totalAmount));
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
                >
                  <option value="UNPAID">Unpaid (Add to Vendor Credit)</option>
                  <option value="CASH_DRAWER">Cash Register Drawer (Auto Cash Out)</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="DIGITAL_WALLET">JazzCash / Easypaisa</option>
                  <option value="OWNER_CASH">Owner Personal Cash</option>
                </select>
              </div>

              {paymentMode !== 'UNPAID' && (
                <>
                  <div>
                    <label className="text-[9px] font-bold uppercase text-cafe-grey block mb-1">Paid Amount Rs.</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(e.target.value)}
                        placeholder="Paid Rs."
                        className="w-full h-9 px-2.5 pr-11 rounded-lg border border-cafe-border bg-cafe-surface font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
                      />
                      <button
                        type="button"
                        onClick={() => setPaidAmount(String(totalAmount))}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-extrabold text-cafe-mocha hover:underline cursor-pointer"
                      >
                        FULL
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase text-cafe-grey block mb-1">Ref / TID #</label>
                    <input
                      type="text"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="Optional"
                      className="w-full h-9 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface font-mono text-[11px] focus:outline-hidden focus:border-cafe-black"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Narration Preview */}
          <div className="px-3 py-2 rounded-xl border border-cafe-border bg-cafe-bg/60 text-[11px] flex items-center justify-between gap-2">
            <span className="text-[9px] font-extrabold uppercase tracking-widest text-cafe-grey shrink-0">
              Auto Narration
            </span>
            <span className="font-mono text-cafe-black truncate">{narrationPreview}</span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-cafe-border/80 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || loading}
              onClick={() => submitBill(true)}
              className="h-9 px-4 rounded-xl border border-cafe-black bg-cafe-surface hover:bg-cafe-hover text-cafe-black font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <FileDown size={13} />
              <span>{saving ? 'Posting...' : 'Post & Save PDF'}</span>
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="h-9 px-5 rounded-xl bg-cafe-black hover:bg-cafe-mocha text-cafe-bg font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Posting...' : 'Post Purchase Bill'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

