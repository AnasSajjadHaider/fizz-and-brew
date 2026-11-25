import React, { useState, useEffect } from 'react';
import { ArrowDownRight, ArrowUpRight, Wallet, X } from 'lucide-react';

interface CashMovementItem {
  id: string;
  type: 'CASH_IN' | 'CASH_OUT';
  amount: number;
  reason: string;
  createdAt?: string;
}

interface CashMovementModalProps {
  isOpen: boolean;
  activeShift: any;
  onClose: () => void;
  onRecordCashMovement: (type: 'CASH_IN' | 'CASH_OUT', amount: number, reason: string) => Promise<void>;
}

const PRESET_REASONS = [
  'Staff Lunch',
  'Emergency Milk / Supplies',
  'Ice Delivery',
  'Small Change / Change Float',
  'Repair / Maintenance',
  'OTHER',
] as const;

const roundCurrency = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const CashMovementModal: React.FC<CashMovementModalProps> = ({
  isOpen,
  activeShift,
  onClose,
  onRecordCashMovement,
}) => {
  const [movementType, setMovementType] = useState<'CASH_OUT' | 'CASH_IN'>('CASH_OUT');
  const [amountInput, setAmountInput] = useState('');
  const [selectedReason, setSelectedReason] = useState<string>('Staff Lunch');
  const [customReason, setCustomReason] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setAmountInput('');
      setCustomReason('');
      setError('');
      setSuccessMessage('');
    }
  }, [isOpen]);

  if (!isOpen || !activeShift) return null;

  const currentDrawerCash = roundCurrency(Number(activeShift.expectedCash || 0));
  const parsedAmount = Number(amountInput);
  const hasValidAmount = amountInput.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount > 0;
  const roundedAmount = hasValidAmount ? roundCurrency(parsedAmount) : 0;

  const exceedsDrawer = movementType === 'CASH_OUT' && hasValidAmount && roundedAmount > currentDrawerCash;
  const projectedBalance = hasValidAmount
    ? roundCurrency(movementType === 'CASH_IN' ? currentDrawerCash + roundedAmount : currentDrawerCash - roundedAmount)
    : currentDrawerCash;

  const resolvedReason = selectedReason === 'OTHER' ? customReason.trim() : selectedReason;
  const movements: CashMovementItem[] = Array.isArray(activeShift.movements) ? activeShift.movements : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!hasValidAmount) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    if (exceedsDrawer) {
      setError(`Cannot take out more than available drawer cash (Rs. ${currentDrawerCash.toLocaleString()}).`);
      return;
    }
    if (!resolvedReason) {
      setError('Please enter a reason for this cash movement.');
      return;
    }

    setLoading(true);
    try {
      await onRecordCashMovement(movementType, roundedAmount, resolvedReason);
      setAmountInput('');
      setCustomReason('');
      setSuccessMessage(
        `${movementType === 'CASH_IN' ? 'Added' : 'Recorded'} Rs. ${roundedAmount.toLocaleString()} (${resolvedReason}).`
      );
    } catch (err: any) {
      setError(err.message || 'Failed to record cash movement.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cafe-border/80 pb-3">
          <div className="flex items-center gap-2">
            <Wallet size={16} className="text-cafe-black" />
            <h2 className="font-black text-sm tracking-tight text-cafe-black">Cash Movement</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono tabular-nums font-bold text-xs text-cafe-black">
              Rs. {currentDrawerCash.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Cash Movement"
              className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Direction Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-cafe-border bg-cafe-bg/70">
            <button
              type="button"
              onClick={() => {
                setMovementType('CASH_OUT');
                setError('');
                setSuccessMessage('');
              }}
              className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                movementType === 'CASH_OUT'
                  ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                  : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              <ArrowUpRight size={14} />
              <span>Cash Out</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMovementType('CASH_IN');
                setError('');
                setSuccessMessage('');
              }}
              className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                movementType === 'CASH_IN'
                  ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                  : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              <ArrowDownRight size={14} />
              <span>Cash In</span>
            </button>
          </div>

          {/* Amount */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Amount (Rs.)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              autoFocus
              placeholder="0"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setError('');
                setSuccessMessage('');
              }}
              className="w-full h-11 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-base font-mono tabular-nums font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            />
          </div>

          {/* Live Balance Preview */}
          <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-cafe-border/80 bg-cafe-bg/45 text-xs">
            <span className="text-cafe-grey font-medium">New Balance</span>
            <span
              className={`font-mono tabular-nums font-extrabold ${
                exceedsDrawer ? 'text-red-600' : 'text-cafe-black'
              }`}
            >
              Rs. {projectedBalance.toLocaleString()}
            </span>
          </div>

          {/* Reason */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Reason</label>
            <select
              value={selectedReason}
              onChange={(e) => {
                setSelectedReason(e.target.value);
                setError('');
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            >
              {PRESET_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason === 'OTHER' ? 'Other' : reason}
                </option>
              ))}
            </select>
          </div>

          {selectedReason === 'OTHER' && (
            <div>
              <input
                type="text"
                maxLength={120}
                placeholder="Reason..."
                value={customReason}
                onChange={(e) => {
                  setCustomReason(e.target.value);
                  setError('');
                }}
                className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 font-bold">
              {error}
            </p>
          )}
          {successMessage && (
            <p className="text-xs text-green-800 bg-green-50 border border-green-200 rounded-xl px-3 py-2 font-bold">
              {successMessage}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-9 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold hover:bg-cafe-hover cursor-pointer transition-colors"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading || !hasValidAmount || exceedsDrawer || !resolvedReason}
              className="flex-[2] h-9 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha disabled:opacity-40 cursor-pointer transition-colors"
            >
              {loading
                ? '...'
                : movementType === 'CASH_OUT'
                ? 'Save Out'
                : 'Save In'}
            </button>
          </div>
        </form>

        {/* Recent Movements in Current Shift */}
        {movements.length > 0 && (
          <div className="pt-2 border-t border-cafe-border/80 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-cafe-grey uppercase tracking-widest">
              <span>Movements</span>
              <span className="tabular-nums">{movements.length}</span>
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/45 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-cafe-black truncate">{m.reason}</div>
                    <div className="text-[10px] text-cafe-grey tabular-nums">
                      {m.createdAt
                        ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : ''}
                    </div>
                  </div>
                  <span
                    className={`font-mono tabular-nums font-bold shrink-0 ${
                      m.type === 'CASH_IN' ? 'text-green-700' : 'text-red-600'
                    }`}
                  >
                    {m.type === 'CASH_IN' ? '+' : '-'}Rs. {Number(m.amount || 0).toLocaleString()}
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

