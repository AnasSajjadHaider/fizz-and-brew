import React, { useState, useEffect } from 'react';
import { adminApi, StockAdjustmentPayload, VendorPaymentMethodType } from '../../services/adminApi';
import { api } from '../../services/api';
import { X, Layers, AlertCircle } from 'lucide-react';

interface StockLogEntry {
  id: string;
  type: 'RESTOCK' | 'ADJUSTMENT' | 'WASTAGE';
  quantityDelta: number;
  unitCost: number | null;
  reason: string | null;
  supplierName: string | null;
  userName: string;
  createdAt: string;
}

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: {
    id: string;
    name: string;
    sku: string;
    unit: string;
    currentStock: number;
    supplierId?: string | null;
    costPerUnit?: number;
  } | null;
  suppliers?: Array<{ id: string; name: string }>;
  onAdjustmentComplete: () => void;
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  ingredient,
  suppliers = [],
  onAdjustmentComplete,
}) => {
  const [type, setType] = useState<'RESTOCK_PURCHASE' | 'WASTAGE_SPOILAGE' | 'MANUAL_AUDIT'>('RESTOCK_PURCHASE');
  const [amount, setAmount] = useState('');
  const [useBulkUnit, setUseBulkUnit] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [recordPurchaseBill, setRecordPurchaseBill] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<VendorPaymentMethodType | 'UNPAID'>('UNPAID');
  const [paidAmount, setPaidAmount] = useState('');
  const [paidManuallyEdited, setPaidManuallyEdited] = useState(false);
  const [reason, setReason] = useState('');
  const [logs, setLogs] = useState<StockLogEntry[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && ingredient) {
      setType('RESTOCK_PURCHASE');
      setAmount('');
      setUseBulkUnit(false);
      setSupplierId(ingredient.supplierId || '');
      setUnitCost(ingredient.costPerUnit ? String(ingredient.costPerUnit) : '');
      setRecordPurchaseBill(true);
      setPaymentMethod('UNPAID');
      setPaidAmount('');
      setPaidManuallyEdited(false);
      setReason('');
      setError('');
      api
        .getIngredientLogs(ingredient.id)
        .then((res) => setLogs(res.logs || []))
        .catch(() => setLogs([]));
    }
  }, [isOpen, ingredient]);

  useEffect(() => {
    if (
      type !== 'RESTOCK_PURCHASE' ||
      !supplierId ||
      !recordPurchaseBill ||
      paymentMethod === 'UNPAID' ||
      paidManuallyEdited
    ) {
      return;
    }
    const q = parseFloat(amount);
    const uc = unitCost.trim() !== '' ? Number(unitCost) : null;
    if (Number.isFinite(q) && q > 0 && uc !== null && Number.isFinite(uc) && uc >= 0) {
      setPaidAmount(String(Math.round(q * uc * 100) / 100));
    } else {
      setPaidAmount('');
    }
  }, [amount, unitCost, paymentMethod, paidManuallyEdited, type, supplierId, recordPurchaseBill]);

  if (!isOpen || !ingredient) return null;

  const canBulkConvert = ingredient.unit === 'g' || ingredient.unit === 'ml';
  const bulkLabel = ingredient.unit === 'g' ? 'kg (×1000g)' : 'L (×1000ml)';
  const multiplier = canBulkConvert && useBulkUnit ? 1000 : 1;

  const rawQty = parseFloat(amount);
  const baseQty =
    Number.isFinite(rawQty) && rawQty !== 0
      ? Math.round(rawQty * multiplier * 10000) / 10000
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!baseQty || (type !== 'MANUAL_AUDIT' && baseQty <= 0)) {
      setError(
        type === 'MANUAL_AUDIT'
          ? 'Please enter a non-zero numeric adjustment (e.g. +50 or -50).'
          : 'Please enter a positive numeric quantity.'
      );
      return;
    }

    if (type === 'WASTAGE_SPOILAGE' && !reason.trim()) {
      setError('A mandatory reason is required for wastage/spoilage logging.');
      return;
    }

    const parsedCost = unitCost.trim() !== '' ? Number(unitCost) : null;
    if (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0)) {
      setError('Unit cost must be a valid non-negative number.');
      return;
    }
    const baseUnitCost =
      parsedCost !== null ? Math.round((parsedCost / multiplier) * 10000) / 10000 : null;

    const parsedPaid = paidAmount.trim() !== '' ? Number(paidAmount) : 0;
    const isBillSync = type === 'RESTOCK_PURCHASE' && Boolean(supplierId) && recordPurchaseBill;
    if (isBillSync && paymentMethod !== 'UNPAID' && (!Number.isFinite(parsedPaid) || parsedPaid <= 0)) {
      setError('Enter paid amount greater than zero or switch payment to Unpaid (Credit).');
      return;
    }
    const unitLabelStr = useBulkUnit && canBulkConvert ? (ingredient.unit === 'g' ? 'kg' : 'L') : ingredient.unit;

    setLoading(true);
    setError('');

    try {
      const payload: StockAdjustmentPayload = {
        ingredientId: ingredient.id,
        quantityChange: baseQty,
        type,
        supplierId: type === 'RESTOCK_PURCHASE' && supplierId ? supplierId : null,
        unitCost: type === 'RESTOCK_PURCHASE' ? baseUnitCost : null,
        reason: reason.trim() || (type === 'RESTOCK_PURCHASE' ? 'Vendor restock' : undefined),
        ...(isBillSync
          ? {
              recordPurchaseBill: true,
              unitLabel: unitLabelStr,
              unitMultiplier: multiplier,
              ...(paymentMethod !== 'UNPAID' && parsedPaid > 0
                ? { paidAmount: parsedPaid, paymentMethod }
                : { paidAmount: 0 }),
            }
          : {}),
      };

      await adminApi.adjustStock(payload);
      onAdjustmentComplete();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to adjust stock');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 backdrop-blur-xs select-none">
      <div className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-cafe-border/80">
          <div className="flex items-center gap-2">
            <Layers size={16} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">Adjust Stock</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {/* Current Ingredient Summary */}
        <div className="p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/50 space-y-1">
          <div className="font-bold text-sm text-cafe-black">{ingredient.name}</div>
          <div className="flex items-center justify-between text-xs text-cafe-grey">
            <span className="font-mono">{ingredient.sku}</span>
            <span className="font-mono tabular-nums font-bold text-cafe-black">
              {ingredient.currentStock.toLocaleString()} {ingredient.unit}
              {ingredient.unit === 'g'
                ? ` (${(Math.round((ingredient.currentStock / 1000) * 100) / 100).toLocaleString()} kg)`
                : ingredient.unit === 'ml'
                  ? ` (${(Math.round((ingredient.currentStock / 1000) * 100) / 100).toLocaleString()} L)`
                  : ''}
            </span>
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setType('RESTOCK_PURCHASE')}
              className={`h-9 rounded-xl border font-bold transition-all cursor-pointer ${type === 'RESTOCK_PURCHASE'
                ? 'bg-green-700 text-white border-green-700'
                : 'border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover'
                }`}
            >
              + Restock
            </button>
            <button
              type="button"
              onClick={() => setType('WASTAGE_SPOILAGE')}
              className={`h-9 rounded-xl border font-bold transition-all cursor-pointer ${type === 'WASTAGE_SPOILAGE'
                ? 'bg-red-700 text-white border-red-700'
                : 'border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover'
                }`}
            >
              - Wastage
            </button>
            <button
              type="button"
              onClick={() => setType('MANUAL_AUDIT')}
              className={`h-9 rounded-xl border font-bold transition-all cursor-pointer ${type === 'MANUAL_AUDIT'
                ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                : 'border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover'
                }`}
            >
              ± Audit
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey">
                Qty ({useBulkUnit && canBulkConvert ? (ingredient.unit === 'g' ? 'kg' : 'L') : ingredient.unit})
              </label>
              {canBulkConvert && (
                <button
                  type="button"
                  onClick={() => {
                    const nextBulk = !useBulkUnit;
                    setUseBulkUnit(nextBulk);
                    if (unitCost.trim() !== '' && Number.isFinite(Number(unitCost))) {
                      const converted = nextBulk
                        ? Math.round(Number(unitCost) * 1000 * 10000) / 10000
                        : Math.round((Number(unitCost) / 1000) * 10000) / 10000;
                      setUnitCost(String(converted));
                    }
                  }}
                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer ${useBulkUnit
                    ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                    : 'bg-cafe-bg text-cafe-grey border-cafe-border hover:text-cafe-black'
                    }`}
                >
                  {bulkLabel}
                </button>
              )}
            </div>
            <input
              type="number"
              step="any"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Amount (${useBulkUnit && canBulkConvert ? (ingredient.unit === 'g' ? 'kg' : 'L') : ingredient.unit})`}
              className="w-full h-10 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono tabular-nums font-bold text-sm focus:border-cafe-black focus:outline-hidden"
            />
            {useBulkUnit && baseQty > 0 && (
              <div className="text-[11px] text-cafe-grey font-mono tabular-nums mt-1">
                = <strong className="text-cafe-black">{baseQty.toLocaleString()} {ingredient.unit}</strong>
              </div>
            )}
          </div>

          {type === 'RESTOCK_PURCHASE' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                  Supplier
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full h-9 px-2 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold focus:border-cafe-black focus:outline-hidden"
                >
                  <option value="">Optional</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                  Cost / {useBulkUnit && canBulkConvert ? (ingredient.unit === 'g' ? 'kg' : 'L') : ingredient.unit}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Optional"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono tabular-nums font-bold focus:border-cafe-black focus:outline-hidden"
                />
              </div>
            </div>
          )}

          {type === 'RESTOCK_PURCHASE' && supplierId && (
            <div className="p-2.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/45 space-y-2">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-[11px] font-bold text-cafe-black">Post to Vendor Ledger (Bill &amp; AP)</span>
                <input
                  type="checkbox"
                  checked={recordPurchaseBill}
                  onChange={(e) => setRecordPurchaseBill(e.target.checked)}
                  className="accent-cafe-black w-4 h-4 cursor-pointer"
                />
              </label>

              {recordPurchaseBill && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={paymentMethod}
                    onChange={(e) => {
                      const val = e.target.value as VendorPaymentMethodType | 'UNPAID';
                      setPaymentMethod(val);
                      if (val === 'UNPAID') {
                        setPaidManuallyEdited(false);
                        setPaidAmount('');
                      }
                    }}
                    className="h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface text-[11px] font-semibold focus:border-cafe-black focus:outline-hidden"
                  >
                    <option value="UNPAID">Unpaid (Credit)</option>
                    <option value="CASH_DRAWER">Paid: Cash Drawer</option>
                    <option value="BANK_TRANSFER">Paid: Bank</option>
                    <option value="DIGITAL_WALLET">Paid: Wallet</option>
                    <option value="OWNER_CASH">Paid: Owner</option>
                  </select>
                  {paymentMethod !== 'UNPAID' && (
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="Paid Rs."
                      value={paidAmount}
                      onChange={(e) => {
                        setPaidManuallyEdited(true);
                        setPaidAmount(e.target.value);
                      }}
                      className="h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface font-mono tabular-nums font-bold text-[11px] focus:border-cafe-black focus:outline-hidden"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Reason {type === 'WASTAGE_SPOILAGE' ? '*' : ''}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={type === 'WASTAGE_SPOILAGE' ? 'Expired, spilled...' : 'Delivery note...'}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-cafe-border/80">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover font-bold cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="h-9 px-5 rounded-xl bg-cafe-black hover:bg-cafe-mocha text-cafe-bg font-bold transition-colors cursor-pointer"
            >
              {loading ? '...' : 'Save'}
            </button>
          </div>
        </form>

        {/* Recent Stock Audit Trail */}
        {logs.length > 0 && (
          <div className="pt-2 border-t border-cafe-border/80 space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
              History
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
              {logs.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/45 text-[11px]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-cafe-black truncate">
                      {l.supplierName ? `${l.supplierName} · ` : ''}
                      {l.reason || l.type}
                    </div>
                    <div className="text-[10px] text-cafe-grey tabular-nums">
                      {l.userName} · {new Date(l.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <span
                    className={`font-mono tabular-nums font-bold shrink-0 ${l.quantityDelta >= 0 ? 'text-green-700' : 'text-red-600'
                      }`}
                  >
                    {l.quantityDelta >= 0 ? '+' : ''}
                    {l.quantityDelta.toLocaleString()} {ingredient.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
