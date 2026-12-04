import React, { useState, useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useShiftTimerDetails } from '../hooks/useShiftTimer';

interface ShiftModalProps {
  isOpen: boolean;
  activeShift: any;
  onClose: () => void;
  onOpenShift: (openingFloat: number) => Promise<void>;
  onCloseShift: (countedCash: number, notes?: string, force?: boolean) => Promise<any>;
  onReviewPendingOnlineOrders?: () => void;
}

const roundCurrency = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const ShiftModal: React.FC<ShiftModalProps> = ({
  isOpen,
  activeShift,
  onClose,
  onOpenShift,
  onCloseShift,
  onReviewPendingOnlineOrders,
}) => {
  const [openingFloat, setOpeningFloat] = useState('5000');
  const [countedCash, setCountedCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [shiftSummary, setShiftSummary] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [pendingOnlineConflict, setPendingOnlineConflict] = useState<{ count: number; message: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const timerDetails = useShiftTimerDetails(activeShift?.startTime);
  const elapsedDuration = timerDetails.elapsed;

  useEffect(() => {
    if (!isOpen) {
      setCountedCash('');
      setClosingNotes('');
      setError('');
      setPendingOnlineConflict(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // 1. Open Shift View (when no shift is active)
  if (!activeShift && !shiftSummary) {
    const handleStartShiftSubmit = async (e?: React.FormEvent) => {
      e?.preventDefault();
      const val = Number(openingFloat);
      if (openingFloat.trim() === '' || !Number.isFinite(val) || val < 0) {
        setError('Please enter a valid non-negative float amount');
        return;
      }

      setLoading(true);
      setError('');
      try {
        await onOpenShift(roundCurrency(val));
      } catch (err: any) {
        setError(err.message || 'Failed to open shift');
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-cafe-border/80 pb-3">
            <h2 className="font-black text-sm tracking-tight text-cafe-black">Open Shift</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Open Shift"
              className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          <form onSubmit={handleStartShiftSubmit} className="space-y-4">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Float (Rs.)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                autoFocus
                value={openingFloat}
                onChange={(e) => {
                  setOpeningFloat(e.target.value);
                  setError('');
                }}
                className="w-full h-11 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xl font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
              />
            </div>

            {error && <p className="text-xs text-red-600 font-bold">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha disabled:opacity-50 flex items-center justify-center cursor-pointer transition-colors"
            >
              {loading ? '...' : 'Start Shift'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. Post-Close Variance Summary
  if (shiftSummary) {
    return (
      <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 text-xs">
          <div className="border-b border-cafe-border/80 pb-2.5">
            <h2 className="font-black text-sm tracking-tight text-cafe-black">Shift Closed</h2>
          </div>
          <div className="space-y-2 p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/50">
            <div className="flex justify-between">
              <span className="text-cafe-grey">Expected</span>
              <span className="font-mono tabular-nums font-bold">Rs. {Number(shiftSummary.expectedCash).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-cafe-grey">Counted</span>
              <span className="font-mono tabular-nums font-bold">Rs. {Number(shiftSummary.countedCash).toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-bold pt-1.5 border-t border-cafe-border text-sm">
              <span>Variance</span>
              <span
                className={`font-mono tabular-nums ${
                  shiftSummary.variance < 0
                    ? 'text-red-600'
                    : shiftSummary.variance > 0
                    ? 'text-amber-700'
                    : 'text-green-700'
                }`}
              >
                {shiftSummary.variance >= 0
                  ? `+Rs. ${Number(shiftSummary.variance).toLocaleString()}`
                  : `-Rs. ${Math.abs(Number(shiftSummary.variance)).toLocaleString()}`}{' '}
                ({shiftSummary.varianceStatus})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShiftSummary(null);
              onClose();
            }}
            className="w-full h-10 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  // 3. Active Shift & End Shift Reconciliation
  const opening = roundCurrency(Number(activeShift.openingFloat || 0));
  const cashSales = roundCurrency(Number(activeShift.cashSales || 0));
  const cashIn = roundCurrency(Number(activeShift.cashIn || 0));
  const cashOut = roundCurrency(Number(activeShift.cashOut || 0));
  const expectedCash = roundCurrency(Number(activeShift.expectedCash || 0));

  const parsedCounted = Number(countedCash);
  const hasValidCounted = countedCash.trim() !== '' && Number.isFinite(parsedCounted) && parsedCounted >= 0;
  const liveVariance = hasValidCounted ? roundCurrency(parsedCounted - expectedCash) : null;

  const submitCloseShift = async (forceClose = false) => {
    if (!hasValidCounted) {
      setError('Enter a valid non-negative counted cash amount.');
      return;
    }

    setLoading(true);
    setError('');
    setPendingOnlineConflict(null);
    try {
      const summary = await onCloseShift(
        roundCurrency(parsedCounted),
        closingNotes.trim() || undefined,
        forceClose
      );
      setShiftSummary(summary);
    } catch (err: any) {
      if (err?.status === 409 && typeof err?.data?.pendingOnlineOrdersCount === 'number') {
        setPendingOnlineConflict({
          count: err.data.pendingOnlineOrdersCount,
          message: err.message || `${err.data.pendingOnlineOrdersCount} pending online order(s) unresolved.`,
        });
      } else {
        setError(err.message || 'Failed to close shift');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCloseShift = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await submitCloseShift(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
        <div className="flex justify-between items-center border-b border-cafe-border/80 pb-3">
          <h2 className="font-black text-sm tracking-tight text-cafe-black">Shift Register</h2>
          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums font-bold text-xs text-cafe-black">
              Rs. {expectedCash.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Shift Register"
              className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Overdue / Stale Shift Warning */}
        {(activeShift.isStale || timerDetails.isStale) && (
          <div className="p-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Shift Open ({timerDetails.hours}h)</span>
              <span className="text-[11px] text-amber-800">Count &amp; close register.</span>
            </div>
          </div>
        )}

        {/* Live Shift Telemetry Banner */}
        <div className="p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/50 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  timerDetails.isStale ? 'bg-amber-500' : 'bg-green-500'
                } animate-pulse`}
              ></span>
              <span className="font-extrabold text-cafe-black">
                {activeShift.cashier || activeShift.cashierName}
              </span>
              {activeShift.cashierUsername && (
                <span className="text-[10px] text-cafe-grey font-mono">@{activeShift.cashierUsername}</span>
              )}
            </div>
            <span
              className={`font-mono tabular-nums font-bold px-1.5 py-0.5 rounded-md border text-[11px] ${
                timerDetails.isStale
                  ? 'text-red-700 bg-red-50 border-red-200'
                  : timerDetails.isExtended
                  ? 'text-amber-800 bg-amber-50 border-amber-200'
                  : 'text-green-800 bg-green-50 border-green-200'
              }`}
            >
              {elapsedDuration}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-cafe-grey pt-1.5 border-t border-cafe-border/60 tabular-nums">
            <span>
              {activeShift.startTime
                ? new Date(activeShift.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : '---'}
            </span>
            <span className="font-mono font-semibold text-cafe-black">
              Rs. {Number(activeShift.totalSales || activeShift.cashSales || 0).toLocaleString()} ·{' '}
              {activeShift.ordersCount || 0} orders
            </span>
          </div>
        </div>

        {/* Drawer Cash Breakdown */}
        <div className="p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/35 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-cafe-grey">Opening Float</span>
            <span className="font-mono tabular-nums font-semibold">Rs. {opening.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-cafe-grey">+ Cash Sales</span>
            <span className="font-mono tabular-nums font-semibold text-green-700">+ Rs. {cashSales.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-cafe-grey">+ Cash In</span>
            <span className="font-mono tabular-nums font-semibold text-green-700">+ Rs. {cashIn.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-cafe-grey">- Cash Out</span>
            <span className="font-mono tabular-nums font-semibold text-red-600">- Rs. {cashOut.toLocaleString()}</span>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-cafe-border font-extrabold text-cafe-black">
            <span>Expected</span>
            <span className="font-mono tabular-nums text-sm">Rs. {expectedCash.toLocaleString()}</span>
          </div>
        </div>

        {/* End Shift Form */}
        <form onSubmit={handleCloseShift} className="space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Counted Cash (Rs.)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              autoFocus
              placeholder="0"
              value={countedCash}
              onChange={(e) => {
                setCountedCash(e.target.value);
                setError('');
              }}
              className="w-full h-11 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-base font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
            />
          </div>

          {liveVariance !== null && (
            <div
              className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold ${
                liveVariance < 0
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : liveVariance > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-green-200 bg-green-50 text-green-800'
              }`}
            >
              <span>Variance</span>
              <span className="font-mono tabular-nums">
                {liveVariance === 0
                  ? 'Balanced (Rs. 0)'
                  : liveVariance > 0
                  ? `Over (+Rs. ${liveVariance.toLocaleString()})`
                  : `Short (-Rs. ${Math.abs(liveVariance).toLocaleString()})`}
              </span>
            </div>
          )}

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Notes</label>
            <input
              type="text"
              maxLength={250}
              placeholder="Optional..."
              value={closingNotes}
              onChange={(e) => setClosingNotes(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs focus:outline-hidden focus:border-cafe-black"
            />
          </div>

          {error && <p className="text-xs text-red-600 font-bold">{error}</p>}

          {pendingOnlineConflict && (
            <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 space-y-2.5 text-xs">
              <div className="flex items-start gap-2 text-amber-950">
                <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold">
                    {pendingOnlineConflict.count} Pending Online Order{pendingOnlineConflict.count === 1 ? '' : 's'}
                  </div>
                  <p className="text-[11px] text-amber-800 mt-0.5 leading-snug">
                    {pendingOnlineConflict.message}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                {onReviewPendingOnlineOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingOnlineConflict(null);
                      onClose();
                      onReviewPendingOnlineOrders();
                    }}
                    className="flex-1 h-8 rounded-lg border border-amber-400 bg-white hover:bg-amber-100 text-amber-950 text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    Review Online Orders
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => submitCloseShift(true)}
                  className="flex-1 h-8 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  {loading ? '...' : 'Force Close Shift'}
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold hover:bg-cafe-hover cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !hasValidCounted}
              className="flex-[2] h-10 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha disabled:opacity-40 cursor-pointer transition-colors"
            >
              {loading ? '...' : 'Close Shift'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
