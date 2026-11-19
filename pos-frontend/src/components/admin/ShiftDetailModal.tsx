import React from 'react';
import { ShiftHistoryItem } from '../../services/adminApi';
import { X, Clock, DollarSign, ArrowDownRight, ArrowUpRight } from 'lucide-react';

interface ShiftDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  shift: ShiftHistoryItem | null;
}

export const ShiftDetailModal: React.FC<ShiftDetailModalProps> = ({ isOpen, onClose, shift }) => {
  if (!isOpen || !shift) return null;

  const isShort = shift.variance !== null && shift.variance < 0;
  const isOver = shift.variance !== null && shift.variance > 0;
  const isBalanced = shift.variance !== null && shift.variance === 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs select-none">
      <div className="w-full max-w-lg rounded-xl border border-cafe-border bg-cafe-surface p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-cafe-border">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-cafe-black" />
            <div>
              <h3 className="font-extrabold text-base tracking-tight">Shift Financial Audit</h3>
              <p className="text-xs text-cafe-grey">
                Cashier: <span className="font-bold text-cafe-black">{shift.cashierName}</span> (@{shift.cashierUsername})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Status & Timestamps */}
        <div className="grid grid-cols-2 gap-3 text-xs bg-cafe-bg/60 p-3 rounded-lg border border-cafe-border">
          <div>
            <span className="text-cafe-grey font-bold block mb-0.5 uppercase tracking-wider text-[10px]">Opened At</span>
            <span className="font-semibold">{new Date(shift.startTime).toLocaleString()}</span>
          </div>
          <div>
            <span className="text-cafe-grey font-bold block mb-0.5 uppercase tracking-wider text-[10px]">Closed At</span>
            <span className="font-semibold">
              {shift.endTime ? new Date(shift.endTime).toLocaleString() : 'Currently Active (OPEN)'}
            </span>
          </div>
        </div>

        {/* Financial Flow Breakdown */}
        <div className="space-y-2 text-xs">
          <div className="flex justify-between py-1.5 border-b border-cafe-border">
            <span className="text-cafe-grey font-medium">Opening Float</span>
            <span className="font-mono font-bold">Rs. {shift.openingFloat.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border">
            <span className="text-cafe-grey font-medium">+ Cash Sales ({shift.ordersCount} orders)</span>
            <span className="font-mono font-bold text-green-700">+ Rs. {shift.cashSales.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border">
            <span className="text-cafe-grey font-medium">+ Card / Digital Sales</span>
            <span className="font-mono font-bold">Rs. {shift.cardSales.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border">
            <span className="text-cafe-grey font-medium flex items-center gap-1">
              <ArrowDownRight size={13} className="text-green-600" />
              <span>+ Cash In (Float add)</span>
            </span>
            <span className="font-mono font-bold text-green-700">+ Rs. {shift.cashIn.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-cafe-border">
            <span className="text-cafe-grey font-medium flex items-center gap-1">
              <ArrowUpRight size={13} className="text-red-600" />
              <span>- Petty Cash Out (Expenses)</span>
            </span>
            <span className="font-mono font-bold text-red-600">- Rs. {shift.cashOut.toLocaleString()}</span>
          </div>
          <div className="flex justify-between py-2 border-b-2 border-cafe-black font-bold">
            <span>= Expected Closing Cash in Till</span>
            <span className="font-mono text-sm">
              Rs. {shift.expectedCash !== null ? shift.expectedCash.toLocaleString() : '---'}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-cafe-border font-bold">
            <span>Physical Counted Cash</span>
            <span className="font-mono text-sm">
              Rs. {shift.countedCash !== null ? shift.countedCash.toLocaleString() : '---'}
            </span>
          </div>
        </div>

        {/* Variance Banner (Review Focus 5) */}
        {shift.variance !== null && (
          <div
            className={`p-3 rounded-lg border flex items-center justify-between text-xs font-bold ${
              isShort
                ? 'border-red-300 bg-red-50 text-red-900'
                : isOver
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-green-300 bg-green-50 text-green-900'
            }`}
          >
            <span>Closing Variance Status:</span>
            <span className="text-sm font-black font-mono">
              {isShort && `Short: -Rs. ${Math.abs(shift.variance).toLocaleString()}`}
              {isOver && `Over: +Rs. ${shift.variance.toLocaleString()}`}
              {isBalanced && 'Balanced: Rs. 0'}
            </span>
          </div>
        )}

        {shift.notes && (
          <div className="text-xs bg-cafe-bg p-3 rounded border border-cafe-border space-y-1">
            <span className="font-bold text-cafe-grey block uppercase text-[10px]">Closing Notes</span>
            <p className="text-cafe-black italic">{shift.notes}</p>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="h-9 px-5 rounded bg-cafe-black text-cafe-bg hover:bg-zinc-800 text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

