import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useShiftTimerDetails } from '../hooks/useShiftTimer';

interface ShiftModalProps {
  isOpen: boolean;
  activeShift: any;
  onClose: () => void;
  onOpenShift: (openingFloat: number) => Promise<void>;
  onRecordCashMovement: (type: 'CASH_IN' | 'CASH_OUT', amount: number, reason: string) => Promise<void>;
  onCloseShift: (countedCash: number) => Promise<any>;
}

export const ShiftModal: React.FC<ShiftModalProps> = ({
  isOpen,
  activeShift,
  onClose,
  onOpenShift,
  onRecordCashMovement,
  onCloseShift,
}) => {
  const [tab, setTab] = useState<'PETTY_CASH' | 'CLOSE'>('PETTY_CASH');
  const [openingFloat, setOpeningFloat] = useState('5000');
  const [movementType, setMovementType] = useState<'CASH_IN' | 'CASH_OUT'>('CASH_OUT');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementReason, setMovementReason] = useState('Staff Lunch');
  const [countedCash, setCountedCash] = useState('');
  const [shiftSummary, setShiftSummary] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const timerDetails = useShiftTimerDetails(activeShift?.startTime);
  const elapsedDuration = timerDetails.elapsed;

  // Auto-switch to CLOSE tab if shift is stale
  useEffect(() => {
    if (activeShift?.isStale || timerDetails.isStale) {
      setTab('CLOSE');
    }
  }, [activeShift, timerDetails.isStale]);

  if (!isOpen) return null;

  // If no shift is open, prompt to open
  if (!activeShift) {
    const handleStartShiftSubmit = async (e?: React.FormEvent) => {
      e?.preventDefault();
      const val = Number(openingFloat);
      if (isNaN(val) || val < 0) {
        setError('Please enter a valid float amount');
        return;
      }

      setLoading(true);
      setError('');
      try {
        await onOpenShift(val);
      } catch (err: any) {
        setError(err.message || 'Failed to open shift');
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-xl border border-cafe-border bg-cafe-surface p-5 shadow-xl space-y-4">
          <div className="border-b border-cafe-border pb-2">
            <h2 className="font-bold text-base">Open Shift Register</h2>
            <p className="text-xs text-cafe-grey">Enter starting cash float to begin shift.</p>
          </div>

          <form onSubmit={handleStartShiftSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-cafe-grey block mb-1">Opening Float (Rs.)</label>
              <input
                type="number"
                autoFocus
                value={openingFloat}
                onChange={(e) => setOpeningFloat(e.target.value)}
                className="w-full h-11 px-3 rounded border border-cafe-border bg-cafe-bg text-xl font-bold focus:outline-none focus:ring-1 focus:ring-cafe-black"
              />
            </div>

            {error && <p className="text-xs text-red-600 font-bold">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded bg-cafe-black text-cafe-bg text-xs font-bold hover:opacity-90 disabled:opacity-50 flex items-center justify-center"
            >
              {loading ? 'Opening...' : 'Start Shift (Enter)'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Summary display after closing
  if (shiftSummary) {
    return (
      <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-xl border border-cafe-border bg-cafe-surface p-5 shadow-xl space-y-4 text-xs">
          <div className="border-b border-cafe-border pb-2">
            <h2 className="font-bold text-base">Shift Closed</h2>
            <span className="text-cafe-grey">Variance Summary</span>
          </div>
          <div className="space-y-2 p-3 rounded border border-cafe-border bg-cafe-bg">
            <div className="flex justify-between">
              <span>Expected Cash</span>
              <span className="font-bold">Rs. {shiftSummary.expectedCash}</span>
            </div>
            <div className="flex justify-between">
              <span>Counted Cash</span>
              <span className="font-bold">Rs. {shiftSummary.countedCash}</span>
            </div>
            <div className="flex justify-between font-bold pt-1.5 border-t border-cafe-border text-sm">
              <span>Variance</span>
              <span className={shiftSummary.variance < 0 ? 'text-red-600' : 'text-green-700'}>
                {shiftSummary.variance >= 0 ? `+Rs. ${shiftSummary.variance}` : `-Rs. ${Math.abs(shiftSummary.variance)}`} ({shiftSummary.varianceStatus})
              </span>
            </div>
          </div>
          <button
            onClick={() => {
              setShiftSummary(null);
              onClose();
            }}
            className="w-full h-11 rounded bg-cafe-black text-cafe-bg text-xs font-bold"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  const handleCashMovement = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const amt = Number(movementAmount);
    if (!amt || amt <= 0 || !movementReason.trim()) return;

    setLoading(true);
    setError('');
    try {
      await onRecordCashMovement(movementType, amt, movementReason.trim());
      setMovementAmount('');
    } catch (err: any) {
      setError(err.message || 'Failed to record movement');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseShift = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const counted = Number(countedCash);
    if (isNaN(counted)) return;

    setLoading(true);
    setError('');
    try {
      const summary = await onCloseShift(counted);
      setShiftSummary(summary);
    } catch (err: any) {
      setError(err.message || 'Failed to close shift');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-cafe-border bg-cafe-surface p-5 shadow-xl space-y-4">
        <div className="flex justify-between items-center border-b border-cafe-border pb-2">
          <h2 className="font-bold text-sm">Shift Register</h2>
          <span className="font-bold text-xs text-cafe-grey">In Drawer: Rs. {Number(activeShift.expectedCash || 0).toLocaleString()}</span>
        </div>

        {/* Overdue / Stale Shift Warning */}
        {(activeShift.isStale || timerDetails.isStale) && (
          <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs flex items-start gap-2 shadow-xs">
            <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Previous Shift Left Open ({timerDetails.hours}h ago)</span>
              <span className="text-[11px] text-amber-800">
                This drawer was opened on {activeShift.startTime ? new Date(activeShift.startTime).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'earlier'}. Please count cash and close register to balance accounts.
              </span>
            </div>
          </div>
        )}

        {/* Live Shift Telemetry Banner */}
        <div className="p-2.5 rounded-lg border border-cafe-border bg-cafe-bg text-xs space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${timerDetails.isStale ? 'bg-amber-500' : 'bg-green-500'} animate-pulse`}></span>
              <span className="font-extrabold text-cafe-black">{activeShift.cashier || activeShift.cashierName}</span>
              {activeShift.cashierUsername && (
                <span className="text-[10px] text-cafe-grey font-mono">@{activeShift.cashierUsername}</span>
              )}
            </div>
            <span
              className={`font-mono font-bold px-1.5 py-0.5 rounded border text-[11px] ${
                timerDetails.isStale
                  ? 'text-red-700 bg-red-50 border-red-200'
                  : timerDetails.isExtended
                  ? 'text-amber-800 bg-amber-50 border-amber-200'
                  : 'text-green-800 bg-green-50 border-green-200'
              }`}
            >
              ⏱️ {elapsedDuration}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-cafe-grey pt-1 border-t border-cafe-border/60">
            <span>
              Started: {activeShift.startTime ? new Date(activeShift.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '---'}
            </span>
            <span className="font-mono font-semibold text-cafe-black">
              Rs. {Number(activeShift.totalSales || activeShift.cashSales || 0).toLocaleString()} • {activeShift.ordersCount || 0} orders
            </span>
          </div>
        </div>

        {/* Tab switch */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded border border-cafe-border bg-cafe-bg">
          <button
            onClick={() => setTab('PETTY_CASH')}
            className={`h-8 rounded text-xs font-bold transition-all ${
              tab === 'PETTY_CASH' ? 'bg-cafe-black text-cafe-bg' : 'hover:bg-cafe-hover text-cafe-black'
            }`}
          >
            Cash Movement
          </button>
          <button
            onClick={() => setTab('CLOSE')}
            className={`h-8 rounded text-xs font-bold transition-all ${
              tab === 'CLOSE' ? 'bg-cafe-black text-cafe-bg' : 'hover:bg-cafe-hover text-cafe-black'
            }`}
          >
            End Shift
          </button>
        </div>

        {tab === 'PETTY_CASH' ? (
          <form onSubmit={handleCashMovement} className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMovementType('CASH_OUT')}
                className={`h-8 rounded border text-xs font-bold ${
                  movementType === 'CASH_OUT' ? 'bg-cafe-black text-cafe-bg' : 'border-cafe-border bg-cafe-bg'
                }`}
              >
                Cash Out
              </button>
              <button
                type="button"
                onClick={() => setMovementType('CASH_IN')}
                className={`h-8 rounded border text-xs font-bold ${
                  movementType === 'CASH_IN' ? 'bg-cafe-black text-cafe-bg' : 'border-cafe-border bg-cafe-bg'
                }`}
              >
                Cash In
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-cafe-grey block mb-1">Amount</label>
              <input
                type="number"
                placeholder="Rs."
                value={movementAmount}
                onChange={(e) => setMovementAmount(e.target.value)}
                className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-bold focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-cafe-grey block mb-1">Reason</label>
              <select
                value={movementReason}
                onChange={(e) => setMovementReason(e.target.value)}
                className="w-full h-10 px-2 rounded border border-cafe-border bg-cafe-bg text-xs font-semibold focus:outline-none"
              >
                <option value="Staff Lunch">Staff Lunch</option>
                <option value="Emergency Milk / Supplies">Emergency Milk / Supplies</option>
                <option value="Ice Delivery">Ice Delivery</option>
                <option value="Small Change / Change Float">Small Change / Change Float</option>
                <option value="Repair / Maintenance">Repair / Maintenance</option>
              </select>
            </div>

            {error && <p className="text-xs text-red-600 font-bold">{error}</p>}

            <button
              type="submit"
              disabled={loading || !movementAmount}
              className="w-full h-10 rounded bg-cafe-black text-cafe-bg text-xs font-bold hover:opacity-90 disabled:opacity-40"
            >
              {loading ? 'Recording...' : 'Record Movement'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCloseShift} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-cafe-grey block mb-1">Physical Counted Cash</label>
              <input
                type="number"
                autoFocus
                placeholder="Count drawer cash"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                className="w-full h-11 px-3 rounded border border-cafe-border bg-cafe-bg text-base font-bold focus:outline-none"
              />
            </div>

            {error && <p className="text-xs text-red-600 font-bold">{error}</p>}

            <button
              type="submit"
              disabled={loading || !countedCash}
              className="w-full h-10 rounded bg-cafe-black text-cafe-bg text-xs font-bold hover:opacity-90 disabled:opacity-40"
            >
              {loading ? 'Closing...' : 'Close & Reconcile'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-cafe-border">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-9 rounded border border-cafe-border bg-cafe-surface text-xs font-bold hover:bg-cafe-hover"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
