import React, { useState } from 'react';
import { adminApi, StockAdjustmentPayload } from '../../services/adminApi';
import { X, Layers, AlertCircle } from 'lucide-react';

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: {
    id: string;
    name: string;
    sku: string;
    unit: string;
    currentStock: number;
  } | null;
  onAdjustmentComplete: () => void;
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  ingredient,
  onAdjustmentComplete,
}) => {
  const [type, setType] = useState<'PURCHASE_INTAKE' | 'WASTAGE_SPOILAGE'>('PURCHASE_INTAKE');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !ingredient) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(amount);
    if (isNaN(qty) || qty <= 0) {
      setError('Please enter a positive numeric quantity.');
      return;
    }

    // Review Focus 3: Spoilage / Wastage requires mandatory reason
    if (type === 'WASTAGE_SPOILAGE' && !reason.trim()) {
      setError('A mandatory reason is required for wastage/spoilage logging (e.g. curdled milk, spilled beans).');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const payload: StockAdjustmentPayload = {
        ingredientId: ingredient.id,
        quantityChange: qty,
        type,
        reason: reason.trim() || (type === 'PURCHASE_INTAKE' ? 'Inward stock delivery' : undefined),
      };

      await adminApi.adjustStock(payload);
      onAdjustmentComplete();
      onClose();
      setAmount('');
      setReason('');
      setType('PURCHASE_INTAKE');
    } catch (err: any) {
      setError(err.message || 'Failed to adjust stock');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs select-none">
      <div className="w-full max-w-md rounded-xl border border-cafe-border bg-cafe-surface p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-cafe-border">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-cafe-black" />
            <h3 className="font-extrabold text-base tracking-tight">Adjust Stock Level</h3>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Current Ingredient Summary */}
        <div className="p-3 rounded-lg border border-cafe-border bg-cafe-bg/60 space-y-1">
          <div className="font-bold text-sm">{ingredient.name}</div>
          <div className="flex items-center justify-between text-xs text-cafe-grey">
            <span>SKU: {ingredient.sku}</span>
            <span className="font-mono font-bold text-cafe-black">
              Current: {ingredient.currentStock.toLocaleString()} {ingredient.unit}
            </span>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded border border-red-300 bg-red-50 text-red-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-cafe-grey block mb-1">
              Adjustment Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('PURCHASE_INTAKE')}
                className={`h-9 rounded border text-xs font-bold transition-all cursor-pointer ${
                  type === 'PURCHASE_INTAKE'
                    ? 'bg-green-700 text-white border-green-700'
                    : 'border-cafe-border bg-cafe-bg hover:bg-cafe-hover'
                }`}
              >
                + Inward Delivery
              </button>
              <button
                type="button"
                onClick={() => setType('WASTAGE_SPOILAGE')}
                className={`h-9 rounded border text-xs font-bold transition-all cursor-pointer ${
                  type === 'WASTAGE_SPOILAGE'
                    ? 'bg-red-700 text-white border-red-700'
                    : 'border-cafe-border bg-cafe-bg hover:bg-cafe-hover'
                }`}
              >
                - Spoilage / Wastage
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-cafe-grey block mb-1">
              Quantity ({ingredient.unit})
            </label>
            <input
              type="number"
              step="any"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Enter amount in ${ingredient.unit}`}
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-cafe-grey block mb-1">
              Reason {type === 'WASTAGE_SPOILAGE' ? '(Mandatory)' : '(Optional)'}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                type === 'WASTAGE_SPOILAGE'
                  ? 'e.g. Expired milk, dropped cup, test espresso extraction'
                  : 'e.g. Weekly stock purchase order'
              }
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-cafe-border">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="h-9 px-5 rounded bg-cafe-black hover:bg-zinc-800 text-cafe-bg text-xs font-bold transition-colors cursor-pointer"
            >
              {loading ? 'Saving...' : 'Apply Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

