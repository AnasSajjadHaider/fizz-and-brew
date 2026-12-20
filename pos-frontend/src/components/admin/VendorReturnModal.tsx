import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, RotateCcw, Plus, Trash2, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { adminApi, VendorAccountItem, PurchaseInvoiceRecord } from '../../services/adminApi';

interface IngredientOption {
  id: string;
  name: string;
  unit: string;
  costPerUnit: number;
  supplierId?: string | null;
}

interface ReturnLineDraft {
  key: string;
  ingredientId: string;
  quantity: string;
  useBulk: boolean;
  unitCost: string;
}

interface VendorReturnModalProps {
  isOpen: boolean;
  vendors: VendorAccountItem[];
  initialVendorId?: string;
  onClose: () => void;
  onSaved: () => void;
}

function makeKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const VendorReturnModal: React.FC<VendorReturnModalProps> = ({
  isOpen,
  vendors,
  initialVendorId,
  onClose,
  onSaved,
}) => {
  const [ingredients, setIngredients] = useState<IngredientOption[]>([]);
  const [vendorId, setVendorId] = useState('');
  const [openBills, setOpenBills] = useState<PurchaseInvoiceRecord[]>([]);
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState('');
  const [reason, setReason] = useState('');
  const [refundToCashDrawer, setRefundToCashDrawer] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [lines, setLines] = useState<ReturnLineDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const wasOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    setError('');
    setVendorId(initialVendorId || vendors[0]?.id || '');
    setPurchaseInvoiceId('');
    setReason('');
    setRefundToCashDrawer(false);
    setIdempotencyKey(`ret-${makeKey()}`);
    api
      .getInventory()
      .then((res) => {
        const list: IngredientOption[] = res.ingredients || [];
        setIngredients(list);
        const first = (initialVendorId && list.find((i) => i.supplierId === initialVendorId)) || list[0];
        if (first) {
          const canBulk = first.unit === 'g' || first.unit === 'ml';
          setLines([
            {
              key: makeKey(),
              ingredientId: first.id,
              quantity: '1',
              useBulk: canBulk,
              unitCost: first.costPerUnit ? String(Math.round(first.costPerUnit * (canBulk ? 1000 : 1) * 100) / 100) : '0',
            },
          ]);
        }
      })
      .catch((err: any) => setError(err.message || 'Failed to load inventory items'));
  }, [isOpen, initialVendorId, vendors]);

  useEffect(() => {
    if (!isOpen || !vendorId) {
      setOpenBills([]);
      return;
    }
    adminApi
      .getPurchaseInvoices({ supplierId: vendorId, limit: 30 })
      .then((res) => setOpenBills((res.invoices || []).filter((b) => b.status !== 'VOIDED')))
      .catch(() => setOpenBills([]));
  }, [isOpen, vendorId]);

  if (!isOpen) return null;

  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const totalReturn = lines.reduce(
    (sum, l) => sum + Math.round((Number(l.quantity) || 0) * (Number(l.unitCost) || 0) * 100) / 100,
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!vendorId || !reason.trim() || lines.length === 0) {
      setError('Vendor, reason, and at least one item are required.');
      return;
    }

    const payloadItems: Array<{
      ingredientId: string;
      quantity: number;
      unitLabel: string;
      unitMultiplier: number;
      unitCost: number;
    }> = [];
    for (const l of lines) {
      const ing = ingMap.get(l.ingredientId);
      if (!ing) {
        setError('Please select a valid ingredient for every return row.');
        return;
      }
      const canBulk = ing.unit === 'g' || ing.unit === 'ml';
      const mult = canBulk && l.useBulk ? 1000 : 1;
      const unitLabel = canBulk && l.useBulk ? (ing.unit === 'g' ? 'kg' : 'L') : ing.unit;
      payloadItems.push({
        ingredientId: l.ingredientId,
        quantity: Number(l.quantity),
        unitLabel,
        unitMultiplier: mult,
        unitCost: Number(l.unitCost) || 0,
      });
    }

    if (payloadItems.some((i) => !Number.isFinite(i.quantity) || i.quantity <= 0)) {
      setError('All return quantities must be greater than zero.');
      return;
    }

    try {
      setSaving(true);
      await adminApi.createPurchaseReturn(vendorId, {
        purchaseInvoiceId: purchaseInvoiceId || null,
        reason: reason.trim(),
        refundToCashDrawer,
        idempotencyKey,
        items: payloadItems,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record purchase return');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] !mt-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-xs"
      >
        <div className="flex items-center justify-between border-b border-cafe-border/80 pb-3">
          <div className="flex items-center gap-2">
            <RotateCcw size={16} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">Purchase Return / Debit Note</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 font-semibold flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Vendor *</label>
            <select
              value={vendorId}
              onChange={(e) => {
                setVendorId(e.target.value);
                setPurchaseInvoiceId('');
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Against Bill (Optional)
            </label>
            <select
              value={purchaseInvoiceId}
              onChange={(e) => setPurchaseInvoiceId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            >
              <option value="">General Credit (Unlinked)</option>
              {openBills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.invoiceNumber} · Due Rs. {b.balanceDue.toLocaleString()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">Return Items</span>
            <button
              type="button"
              onClick={() => {
                const first = ingredients[0];
                if (!first) return;
                const canBulk = first.unit === 'g' || first.unit === 'ml';
                setLines((prev) => [
                  ...prev,
                  {
                    key: makeKey(),
                    ingredientId: first.id,
                    quantity: '1',
                    useBulk: canBulk,
                    unitCost: String(Math.round(first.costPerUnit * (canBulk ? 1000 : 1) * 100) / 100),
                  },
                ]);
              }}
              className="h-7 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus size={12} />
              <span>Add</span>
            </button>
          </div>

          {lines.map((l) => {
            const ing = ingMap.get(l.ingredientId);
            const canBulk = ing?.unit === 'g' || ing?.unit === 'ml';
            const unitText = canBulk && l.useBulk ? (ing?.unit === 'g' ? 'kg' : 'L') : ing?.unit || '';
            return (
              <div key={l.key} className="p-2.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/40 grid grid-cols-12 gap-2 items-center">
                <select
                  value={l.ingredientId}
                  onChange={(e) => {
                    const next = ingMap.get(e.target.value);
                    const nextBulk = next?.unit === 'g' || next?.unit === 'ml';
                    setLines((prev) =>
                      prev.map((x) =>
                        x.key === l.key
                          ? {
                              ...x,
                              ingredientId: e.target.value,
                              useBulk: nextBulk,
                              unitCost: next ? String(Math.round(next.costPerUnit * (nextBulk ? 1000 : 1) * 100) / 100) : '0',
                            }
                          : x
                      )
                    );
                  }}
                  className="col-span-5 h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-semibold"
                >
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  value={l.quantity}
                  onChange={(e) =>
                    setLines((prev) => prev.map((x) => (x.key === l.key ? { ...x, quantity: e.target.value } : x)))
                  }
                  placeholder={`Qty (${unitText})`}
                  className="col-span-2 h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-mono font-bold"
                />
                <button
                  type="button"
                  disabled={!canBulk}
                  onClick={() =>
                    setLines((prev) => prev.map((x) => (x.key === l.key ? { ...x, useBulk: !x.useBulk } : x)))
                  }
                  className="col-span-2 h-8 px-1.5 rounded-lg border border-cafe-border bg-cafe-surface font-bold text-[10px] cursor-pointer disabled:opacity-50"
                >
                  {unitText}
                </button>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={l.unitCost}
                  onChange={(e) =>
                    setLines((prev) => prev.map((x) => (x.key === l.key ? { ...x, unitCost: e.target.value } : x)))
                  }
                  placeholder="Rate"
                  className="col-span-2 h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface font-mono font-bold"
                />
                <div className="col-span-1 flex justify-end">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                      className="w-7 h-7 rounded-lg hover:bg-red-50 text-cafe-grey hover:text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
            Return Reason *
          </label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Expired, damaged packaging, wrong item..."
            className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-medium focus:outline-hidden focus:border-cafe-black"
          />
        </div>

        <label className="p-2.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/45 flex items-center justify-between gap-2 cursor-pointer">
          <span className="font-bold text-cafe-black">Cash refund received directly in Register Drawer</span>
          <input
            type="checkbox"
            checked={refundToCashDrawer}
            onChange={(e) => setRefundToCashDrawer(e.target.checked)}
            className="accent-cafe-black w-4 h-4 cursor-pointer"
          />
        </label>

        <div className="flex items-center justify-between pt-2 border-t border-cafe-border/80">
          <span className="font-mono tabular-nums font-black text-sm text-cafe-black">
            Return Total: Rs. {totalReturn.toLocaleString()}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-xl bg-cafe-black hover:bg-cafe-mocha text-cafe-bg font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Post Return'}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
};

