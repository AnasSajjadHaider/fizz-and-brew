import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Banknote, CreditCard, Split, Delete, Check, X } from 'lucide-react';

interface TenderModalProps {
  isOpen: boolean;
  grandTotal: number;
  netTotal?: number;
  taxConfig?: {
    isEnabled: boolean;
    cashRate: number;
    cardRate: number;
    taxLabel: string;
  };
  onClose: () => void;
  onCompletePayment: (
    paymentMethod: 'CASH' | 'CARD' | 'SPLIT',
    cashAmount: number,
    cardAmount: number,
    tendered: number
  ) => void;
}

export const TenderModal: React.FC<TenderModalProps> = ({
  isOpen,
  grandTotal,
  netTotal,
  taxConfig,
  onClose,
  onCompletePayment,
}) => {
  const [method, setMethod] = useState<'CASH' | 'CARD' | 'SPLIT'>('CASH');
  const [tenderedStr, setTenderedStr] = useState<string>('');
  const [isPristine, setIsPristine] = useState<boolean>(true);
  const [splitCardStr, setSplitCardStr] = useState<string>('');
  const [isSplitPristine, setIsSplitPristine] = useState<boolean>(true);

  const inputRef = useRef<HTMLInputElement>(null);
  const splitInputRef = useRef<HTMLInputElement>(null);

  const baseNet = netTotal !== undefined ? netTotal : grandTotal;
  const splitCardNum = Number(splitCardStr) || 0;
  const activeTaxRate = (() => {
    if (!taxConfig || !taxConfig.isEnabled || baseNet <= 0) return 0;
    if (method === 'CARD') return taxConfig.cardRate;
    if (method === 'SPLIT') {
      const approxCash = Math.max(0, baseNet - splitCardNum);
      return splitCardNum > approxCash ? taxConfig.cardRate : taxConfig.cashRate;
    }
    return taxConfig.cashRate;
  })();
  const taxAmount = taxConfig?.isEnabled
    ? Math.round(((baseNet * activeTaxRate) / 100) * 100) / 100
    : 0;
  const payableTotal = taxConfig
    ? Math.round((baseNet + taxAmount) * 100) / 100
    : grandTotal;

  // Initialize state when opened - by default exact amount filled
  useEffect(() => {
    if (isOpen) {
      setMethod('CASH');
      const initRate = taxConfig?.isEnabled ? taxConfig.cashRate : 0;
      const initTax = Math.round(((baseNet * initRate) / 100) * 100) / 100;
      const initPayable = taxConfig ? Math.round((baseNet + initTax) * 100) / 100 : grandTotal;
      setTenderedStr(String(initPayable));
      setIsPristine(true);
      setSplitCardStr('');
      setIsSplitPristine(true);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [isOpen, grandTotal, baseNet, taxConfig]);

  useEffect(() => {
    if (isOpen && isPristine && method === 'CASH') {
      setTenderedStr(String(payableTotal));
    }
  }, [isOpen, isPristine, method, payableTotal]);

  const tenderedNum = Number(tenderedStr) || 0;
  const splitCashPortion = Math.max(0, payableTotal - splitCardNum);
  const changeDue = method === 'CASH' && tenderedNum > payableTotal ? tenderedNum - payableTotal : 0;
  const isShort = method === 'CASH' && tenderedNum < payableTotal;

  // Keypad inputs for Cash / Split
  const handleKeypadPress = useCallback((val: string) => {
    if (method === 'CASH') {
      if (val === 'CLEAR') {
        setTenderedStr('0');
        setIsPristine(false);
      } else if (val === 'BACKSPACE') {
        setTenderedStr((prev) => {
          if (prev.length <= 1) return '0';
          return prev.slice(0, -1);
        });
        setIsPristine(false);
      } else if (val === '00') {
        setTenderedStr((prev) => {
          if (isPristine || prev === '0' || prev === '') return '0';
          return prev + '00';
        });
        setIsPristine(false);
      } else {
        // Digit 0-9
        setTenderedStr((prev) => {
          if (isPristine || prev === '0' || prev === '') return val;
          return prev + val;
        });
        setIsPristine(false);
      }
    } else if (method === 'SPLIT') {
      if (val === 'CLEAR') {
        setSplitCardStr('0');
        setIsSplitPristine(false);
      } else if (val === 'BACKSPACE') {
        setSplitCardStr((prev) => {
          if (prev.length <= 1) return '0';
          return prev.slice(0, -1);
        });
        setIsSplitPristine(false);
      } else if (val === '00') {
        setSplitCardStr((prev) => {
          if (isSplitPristine || prev === '0' || prev === '') return '0';
          return prev + '00';
        });
        setIsSplitPristine(false);
      } else {
        setSplitCardStr((prev) => {
          if (isSplitPristine || prev === '0' || prev === '') return val;
          return prev + val;
        });
        setIsSplitPristine(false);
      }
    }
  }, [method, isPristine, isSplitPristine]);

  const handleConfirm = useCallback(() => {
    if (method === 'CASH') {
      onCompletePayment('CASH', payableTotal, 0, tenderedNum || payableTotal);
    } else if (method === 'CARD') {
      onCompletePayment('CARD', 0, payableTotal, 0);
    } else {
      onCompletePayment('SPLIT', splitCashPortion, splitCardNum, splitCashPortion);
    }
  }, [method, payableTotal, tenderedNum, splitCashPortion, splitCardNum, onCompletePayment]);

  // Keyboard shortcut support
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      // If typing inside an active input element, let native input handle keys
      if (e.target instanceof HTMLInputElement) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleConfirm();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirm();
      } else if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleKeypadPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeypadPress('BACKSPACE');
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleKeypadPress('CLEAR');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleConfirm, handleKeypadPress, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-none animate-fadeIn">
      <div className="w-full max-w-[420px] rounded-2xl border border-cafe-border bg-[#FAF7F4] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modern Header */}
        <div className="px-5 py-4 bg-white border-b border-cafe-border flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey">Total Payable</div>
            <div className="text-2xl font-black text-cafe-black tracking-tight">
              Rs. {payableTotal.toLocaleString()}
            </div>
            {taxAmount > 0 && (
              <div className="text-[11px] font-semibold text-cafe-grey">
                Net Rs. {baseNet.toLocaleString()} + Tax ({activeTaxRate}%) Rs. {taxAmount.toLocaleString()}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-9 h-9 rounded-full bg-cafe-bg flex items-center justify-center text-cafe-grey hover:text-cafe-black hover:bg-cafe-hover transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Payment Method Selector */}
        <div className="px-5 pt-3.5 pb-2">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-cafe-bg rounded-xl border border-cafe-border/80">
            <button
              type="button"
              onClick={() => {
                setMethod('CASH');
                setTenderedStr(String(payableTotal));
                setIsPristine(true);
                setTimeout(() => {
                  inputRef.current?.focus();
                  inputRef.current?.select();
                }, 50);
              }}
              className={`h-11 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                method === 'CASH'
                  ? 'bg-cafe-black text-white shadow-md'
                  : 'text-cafe-grey hover:text-cafe-black hover:bg-white/50'
              }`}
            >
              <Banknote className="w-4 h-4" />
              <span>Cash</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('CARD')}
              className={`h-11 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                method === 'CARD'
                  ? 'bg-cafe-black text-white shadow-md'
                  : 'text-cafe-grey hover:text-cafe-black hover:bg-white/50'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>Card</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod('SPLIT');
                setSplitCardStr('');
                setIsSplitPristine(true);
                setTimeout(() => {
                  splitInputRef.current?.focus();
                  splitInputRef.current?.select();
                }, 50);
              }}
              className={`h-11 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                method === 'SPLIT'
                  ? 'bg-cafe-black text-white shadow-md'
                  : 'text-cafe-grey hover:text-cafe-black hover:bg-white/50'
              }`}
            >
              <Split className="w-4 h-4" />
              <span>Split</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="px-5 py-2 flex-1 overflow-y-auto space-y-3">
          {/* ================= CASH FLOW ================= */}
          {method === 'CASH' && (
            <div className="space-y-3">
              {/* Tendered Input & Change Readout Displays */}
              <div className="grid grid-cols-2 gap-2">
                {/* Editable Cash Received Input Box */}
                <div className="p-3 bg-white rounded-xl border border-cafe-border flex flex-col justify-between focus-within:ring-2 focus-within:ring-cafe-black transition-all shadow-sm">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-cafe-grey block">
                    Received
                  </label>
                  <div className="flex items-baseline mt-1">
                    <span className="text-sm font-bold text-cafe-grey mr-1 select-none">Rs.</span>
                    <input
                      ref={inputRef}
                      type="number"
                      value={tenderedStr}
                      onChange={(e) => {
                        setTenderedStr(e.target.value);
                        setIsPristine(false);
                      }}
                      onFocus={(e) => e.target.select()}
                      className="w-full text-xl font-black text-cafe-black bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none tracking-tight"
                      placeholder={String(grandTotal)}
                    />
                  </div>
                </div>

                {/* Change Due Readout */}
                <div
                  className={`p-3 rounded-xl border flex flex-col justify-between transition-colors shadow-sm ${
                    changeDue > 0
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : isShort
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-cafe-border text-cafe-black'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                    {changeDue > 0 ? 'Change Due' : isShort ? 'Shortage' : 'Change Due'}
                  </span>
                  <div className="text-xl font-black truncate mt-1">
                    Rs. {(changeDue > 0 ? changeDue : isShort ? grandTotal - tenderedNum : 0).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* On-Screen Touch Keypad */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => {
                  const isClear = k === 'C';
                  const isBack = k === '⌫';
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        if (isClear) handleKeypadPress('CLEAR');
                        else if (isBack) handleKeypadPress('BACKSPACE');
                        else handleKeypadPress(k);
                      }}
                      className={`h-12 rounded-xl font-bold flex items-center justify-center transition-all select-none active:scale-95 ${
                        isClear
                          ? 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-sm'
                          : isBack
                          ? 'bg-cafe-bg border border-cafe-border text-cafe-black hover:bg-cafe-hover'
                          : 'bg-white border border-cafe-border text-cafe-black hover:bg-cafe-hover text-lg shadow-sm'
                      }`}
                    >
                      {isBack ? <Delete className="w-5 h-5 text-cafe-grey" /> : k}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= CARD FLOW ================= */}
          {method === 'CARD' && (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-20 h-20 rounded-2xl bg-cafe-bg border border-cafe-border flex items-center justify-center shadow-inner">
                <CreditCard className="w-10 h-10 text-cafe-mocha animate-pulse" />
              </div>
              <div>
                <h3 className="font-bold text-base text-cafe-black">Charge Card</h3>
                <p className="text-xs text-cafe-grey mt-0.5">Swipe, tap or insert card on POS terminal</p>
              </div>
              <div className="px-5 py-2.5 rounded-xl bg-white border border-cafe-border text-xl font-black text-cafe-black shadow-sm">
                Rs. {grandTotal.toLocaleString()}
              </div>
            </div>
          )}

          {/* ================= SPLIT FLOW ================= */}
          {method === 'SPLIT' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 bg-white rounded-xl border border-cafe-border focus-within:ring-2 focus-within:ring-cafe-black transition-all shadow-sm">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-cafe-grey block">
                    Card Portion
                  </label>
                  <div className="flex items-baseline mt-1">
                    <span className="text-sm font-bold text-cafe-grey mr-1 select-none">Rs.</span>
                    <input
                      ref={splitInputRef}
                      type="number"
                      value={splitCardStr}
                      onChange={(e) => {
                        setSplitCardStr(e.target.value);
                        setIsSplitPristine(false);
                      }}
                      onFocus={(e) => e.target.select()}
                      className="w-full text-xl font-black text-cafe-black bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none tracking-tight"
                      placeholder="0"
                    />
                  </div>
                </div>
                <div className="p-3 bg-white rounded-xl border border-cafe-border shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cafe-grey block">
                    Cash Portion
                  </span>
                  <div className="text-xl font-black text-cafe-mocha truncate mt-1">
                    Rs. {splitCashPortion.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Keypad for Split Card portion */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => {
                  const isClear = k === 'C';
                  const isBack = k === '⌫';
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        if (isClear) handleKeypadPress('CLEAR');
                        else if (isBack) handleKeypadPress('BACKSPACE');
                        else handleKeypadPress(k);
                      }}
                      className={`h-11 rounded-xl font-bold flex items-center justify-center transition-all select-none active:scale-95 ${
                        isClear
                          ? 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs'
                          : isBack
                          ? 'bg-cafe-bg border border-cafe-border text-cafe-black hover:bg-cafe-hover'
                          : 'bg-white border border-cafe-border text-cafe-black hover:bg-cafe-hover text-base shadow-sm'
                      }`}
                    >
                      {isBack ? <Delete className="w-4 h-4 text-cafe-grey" /> : k}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="px-5 py-3.5 bg-white border-t border-cafe-border grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-xl border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-cafe-black text-xs font-bold transition-all active:scale-95 flex items-center justify-center"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="col-span-2 h-12 rounded-xl bg-cafe-black text-white hover:opacity-95 text-sm font-bold shadow-md transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            <span>
              {method === 'CASH'
                ? `Confirm Rs. ${tenderedNum > 0 ? tenderedNum.toLocaleString() : grandTotal.toLocaleString()}`
                : method === 'CARD'
                ? `Charge Rs. ${grandTotal.toLocaleString()}`
                : `Complete Split`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
