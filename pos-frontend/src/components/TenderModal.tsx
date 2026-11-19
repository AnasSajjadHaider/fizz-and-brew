import React, { useState, useEffect, useRef } from 'react';

interface TenderModalProps {
  isOpen: boolean;
  grandTotal: number;
  onClose: () => void;
  onCompletePayment: (paymentMethod: 'CASH' | 'CARD' | 'SPLIT', cashAmount: number, cardAmount: number, tendered: number) => void;
}

export const TenderModal: React.FC<TenderModalProps> = ({
  isOpen,
  grandTotal,
  onClose,
  onCompletePayment,
}) => {
  const [method, setMethod] = useState<'CASH' | 'CARD' | 'SPLIT'>('CASH');
  const [tenderedStr, setTenderedStr] = useState<string>('');
  const [cardPortionStr, setCardPortionStr] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setMethod('CASH');
      setTenderedStr(String(grandTotal));
      setCardPortionStr('0');
      setTimeout(() => inputRef.current?.select(), 50);
    }
  }, [isOpen, grandTotal]);

  if (!isOpen) return null;

  const tenderedNum = Number(tenderedStr) || 0;
  const cardPortion = Number(cardPortionStr) || 0;
  const cashPortion = method === 'SPLIT' ? Math.max(0, grandTotal - cardPortion) : method === 'CASH' ? grandTotal : 0;
  const changeDue = method === 'CASH' && tenderedNum > grandTotal ? tenderedNum - grandTotal : 0;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirm();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const handleConfirm = () => {
    if (method === 'CASH') {
      onCompletePayment('CASH', grandTotal, 0, tenderedNum || grandTotal);
    } else if (method === 'CARD') {
      onCompletePayment('CARD', 0, grandTotal, 0);
    } else {
      onCompletePayment('SPLIT', cashPortion, cardPortion, tenderedNum || cashPortion);
    }
  };

  return (
    <div
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded border border-cafe-border bg-cafe-bg p-4 shadow-xl space-y-4">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-cafe-border pb-2">
          <h2 className="font-bold text-base">Payment</h2>
          <span className="text-xl font-bold">Rs. {grandTotal}</span>
        </div>

        {/* Method Selector */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded border border-cafe-border bg-cafe-surface">
          <button
            onClick={() => setMethod('CASH')}
            className={`h-9 rounded text-xs font-bold transition-all ${
              method === 'CASH' ? 'bg-cafe-black text-cafe-bg' : 'hover:bg-cafe-hover text-cafe-black'
            }`}
          >
            Cash
          </button>
          <button
            onClick={() => setMethod('CARD')}
            className={`h-9 rounded text-xs font-bold transition-all ${
              method === 'CARD' ? 'bg-cafe-black text-cafe-bg' : 'hover:bg-cafe-hover text-cafe-black'
            }`}
          >
            Card
          </button>
          <button
            onClick={() => setMethod('SPLIT')}
            className={`h-9 rounded text-xs font-bold transition-all ${
              method === 'SPLIT' ? 'bg-cafe-black text-cafe-bg' : 'hover:bg-cafe-hover text-cafe-black'
            }`}
          >
            Split
          </button>
        </div>

        {/* Inputs */}
        {method === 'CASH' && (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-cafe-grey block mb-1">Cash Tendered</label>
              <input
                ref={inputRef}
                type="number"
                value={tenderedStr}
                onChange={(e) => setTenderedStr(e.target.value)}
                className="w-full h-11 px-3 rounded border border-cafe-border bg-cafe-surface text-lg font-bold focus:ring-1 focus:ring-cafe-black focus:outline-none"
              />
            </div>

            {/* Quick denomination chips */}
            <div className="flex gap-2">
              {[1000, 2000, 5000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTenderedStr(String(amt))}
                  className="flex-1 h-8 rounded border border-cafe-border bg-cafe-surface text-xs font-bold hover:bg-cafe-hover"
                >
                  Rs. {amt}
                </button>
              ))}
            </div>

            {/* Change Due Display */}
            <div className="p-2 rounded border border-cafe-border bg-cafe-surface flex justify-between items-center text-sm font-bold">
              <span className="text-cafe-grey">Change Due</span>
              <span className="text-base font-bold">Rs. {changeDue}</span>
            </div>
          </div>
        )}

        {method === 'SPLIT' && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-semibold text-cafe-grey block mb-1">Card Amount</label>
              <input
                type="number"
                value={cardPortionStr}
                onChange={(e) => setCardPortionStr(e.target.value)}
                className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-surface font-bold focus:outline-none"
              />
            </div>
            <div className="p-2 rounded border border-cafe-border bg-cafe-surface flex justify-between font-bold">
              <span className="text-cafe-grey">Remaining Cash</span>
              <span>Rs. {cashPortion}</span>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-cafe-border">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="h-11 rounded bg-cafe-black text-cafe-bg hover:opacity-90 text-xs font-bold flex items-center justify-center"
          >
            Complete
          </button>
        </div>
      </div>
    </div>
  );
};

