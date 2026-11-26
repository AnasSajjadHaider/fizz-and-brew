import React from 'react';
import { ShiftHistoryItem } from '../../services/adminApi';
import { X, Clock, ArrowDownRight, ArrowUpRight } from 'lucide-react';

interface ShiftDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  shift: ShiftHistoryItem | null;
  tolerance?: number;
}

export const ShiftDetailModal: React.FC<ShiftDetailModalProps> = ({ isOpen, onClose, shift, tolerance = 10 }) => {
  if (!isOpen || !shift) return null;

  const isShort = shift.variance !== null && shift.variance < 0;
  const isOver = shift.variance !== null && shift.variance > 0;
  const isBalanced = shift.variance !== null && shift.variance === 0;
  const isWithinTolerance = shift.variance !== null && Math.abs(shift.variance) < tolerance;

  const startMs = new Date(shift.startTime).getTime();
  const endMs = shift.endTime ? new Date(shift.endTime).getTime() : Date.now();
  const durationMs = Math.max(0, endMs - startMs);
  const totalMinutes = Math.floor(durationMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const decimalHours = (durationMs / 3600000).toFixed(1);
  const durationLabel = `${hours}h ${minutes}m (${decimalHours} hrs)`;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 backdrop-blur-xs select-none">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-cafe-border/80">
          <div className="flex items-center gap-2.5">
            <Clock size={16} className="text-cafe-black" />
            <div>
              <h3 className="font-black text-sm tracking-tight text-cafe-black">Shift Audit</h3>
              <p className="text-[11px] text-cafe-grey">
                <span className="font-bold text-cafe-black">{shift.cashierName}</span> · @{shift.cashierUsername}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {/* Status & Timestamps */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-cafe-bg/50 p-3 rounded-xl border border-cafe-border/80">
          <div>
            <span className="text-cafe-grey font-bold block mb-0.5 uppercase tracking-widest text-[9px]">Opened</span>
            <span className="font-semibold tabular-nums">{new Date(shift.startTime).toLocaleString()}</span>
          </div>
          <div>
            <span className="text-cafe-grey font-bold block mb-0.5 uppercase tracking-widest text-[9px]">Closed</span>
            <span className="font-semibold tabular-nums">
              {shift.endTime ? new Date(shift.endTime).toLocaleString() : 'Active'}
            </span>
          </div>
          <div>
            <span className="text-cafe-grey font-bold block mb-0.5 uppercase tracking-widest text-[9px]">Duration</span>
            <span className="font-mono tabular-nums font-extrabold text-cafe-black">
              {durationLabel}
            </span>
          </div>
        </div>

        {/* Financial Flow Breakdown */}
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between py-1.5 border-b border-cafe-border/70">
            <span className="text-cafe-grey font-medium">Opening Float</span>
            <span className="font-mono tabular-nums font-bold">Rs. {shift.openingFloat.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border/70">
            <span className="text-cafe-grey font-medium">+ Cash ({shift.ordersCount})</span>
            <span className="font-mono tabular-nums font-bold text-green-700">+ Rs. {shift.cashSales.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border/70">
            <span className="text-cafe-grey font-medium">+ Card</span>
            <span className="font-mono tabular-nums font-bold">Rs. {shift.cardSales.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border/70">
            <span className="text-cafe-grey font-medium">+ Digital</span>
            <span className="font-mono tabular-nums font-bold">Rs. {(shift.digitalSales || 0).toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border/70">
            <span className="text-cafe-grey font-medium flex items-center gap-1">
              <ArrowDownRight size={13} className="text-green-600" />
              <span>+ Cash In</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-green-700">+ Rs. {shift.cashIn.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border/70">
            <span className="text-cafe-grey font-medium flex items-center gap-1">
              <ArrowUpRight size={13} className="text-red-600" />
              <span>- Cash Out</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-red-600">- Rs. {shift.cashOut.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-2 border-b-2 border-cafe-black font-bold">
            <span>Expected</span>
            <span className="font-mono tabular-nums text-sm">
              Rs. {shift.expectedCash !== null ? shift.expectedCash.toLocaleString() : '---'}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-cafe-border/70 font-bold">
            <span>Counted</span>
            <span className="font-mono tabular-nums text-sm">
              Rs. {shift.countedCash !== null ? shift.countedCash.toLocaleString() : '---'}
            </span>
          </div>
        </div>

        {/* Variance Banner (Review Focus 5) */}
        {shift.variance !== null && (
          <div
            className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
              isBalanced
                ? 'border-green-300 bg-green-50 text-green-900'
                : isWithinTolerance
                ? 'border-zinc-300 bg-zinc-100 text-zinc-800'
                : isShort
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            <span>Variance</span>
            <span className="text-sm font-black font-mono tabular-nums">
              {isShort && `Short: -Rs. ${Math.abs(shift.variance).toLocaleString()}`}
              {isOver && `Over: +Rs. ${shift.variance.toLocaleString()}`}
              {isBalanced && 'Balanced: Rs. 0'}
            </span>
          </div>
        )}

        {shift.movements && shift.movements.length > 0 && (
          <div className="space-y-1.5">
            <span className="font-bold text-cafe-grey block uppercase tracking-widest text-[9px]">
              Cash Movements ({shift.movements.length})
            </span>
            <div className="max-h-40 overflow-y-auto divide-y divide-cafe-border/70 rounded-xl border border-cafe-border bg-cafe-bg/40">
              {shift.movements.map((m) => (
                <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-cafe-black truncate">{m.reason}</div>
                    <div className="text-[10px] text-cafe-grey">
                      {m.userName} · {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <span
                    className={`font-mono tabular-nums font-bold shrink-0 ${
                      m.type === 'CASH_IN' ? 'text-green-700' : 'text-red-600'
                    }`}
                  >
                    {m.type === 'CASH_IN' ? '+' : '-'}Rs. {m.amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {shift.notes && (
          <div className="text-xs bg-cafe-bg/60 p-3 rounded-xl border border-cafe-border space-y-1">
            <span className="font-bold text-cafe-grey block uppercase tracking-widest text-[9px]">Notes</span>
            <p className="text-cafe-black italic">{shift.notes}</p>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            onClick={onClose}
            className="h-9 px-5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

