import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Banknote, CreditCard, Split, Delete, Check, X } from 'lucide-react';

interface TenderModalProps {
  isOpen: boolean;
  grandTotal: number;
  netTotal?: number;
  taxableNetAmount?: number;
  deliveryFee?: number;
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
  taxableNetAmount,
  deliveryFee = 0,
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
  const wasOpenRef = useRef<boolean>(false);

  const baseNet = netTotal !== undefined ? netTotal : grandTotal;
  const taxableBase = taxableNetAmount !== undefined ? Math.max(0, taxableNetAmount) : baseNet;
  const cleanDeliveryFee = Math.max(0, Math.round(Number(deliveryFee || 0) * 100) / 100);
  const splitCardNum = Number(splitCardStr) || 0;
  const cardTaxTotal = taxConfig?.isEnabled && taxableBase > 0
    ? Math.round((baseNet + Math.round(((taxableBase * taxConfig.cardRate) / 100) * 100) / 100 + cleanDeliveryFee) * 100) / 100
    : Math.round((baseNet + cleanDeliveryFee) * 100) / 100;
  const cashTaxTotal = taxConfig?.isEnabled && taxableBase > 0
    ? Math.round((baseNet + Math.round(((taxableBase * taxConfig.cashRate) / 100) * 100) / 100 + cleanDeliveryFee) * 100) / 100
    : Math.round((baseNet + cleanDeliveryFee) * 100) / 100;
  const activeTaxRate = (() => {
    if (!taxConfig || !taxConfig.isEnabled || taxableBase <= 0) return 0;
    if (method === 'CARD') return taxConfig.cardRate;
    if (method === 'SPLIT') {
      if (splitCardNum > cardTaxTotal / 2) return taxConfig.cardRate;
      if (taxConfig.cardRate > taxConfig.cashRate && splitCardNum > cashTaxTotal / 2) return taxConfig.cardRate;
      return taxConfig.cashRate;
    }
    return taxConfig.cashRate;
  })();
  const taxAmount = taxConfig?.isEnabled
    ? Math.round(((taxableBase * activeTaxRate) / 100) * 100) / 100
    : 0;
  const payableTotal = taxConfig
    ? Math.round((baseNet + taxAmount + cleanDeliveryFee) * 100) / 100
    : grandTotal;

  // Initialize state only when modal transitions from closed -> open
  const submittingRef = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      submittingRef.current = false;
      setMethod('CASH');
      const initRate = taxConfig?.isEnabled && taxableBase > 0 ? taxConfig.cashRate : 0;
      const initTax = Math.round(((taxableBase * initRate) / 100) * 100) / 100;
      const initPayable = taxConfig ? Math.round((baseNet + initTax + cleanDeliveryFee) * 100) / 100 : grandTotal;
      setTenderedStr(String(initPayable));
      setIsPristine(true);
      setSplitCardStr('');
      setIsSplitPristine(true);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, grandTotal, baseNet, taxableBase, cleanDeliveryFee, taxConfig]);

  useEffect(() => {
    if (isOpen && isPristine && method === 'CASH') {
      setTenderedStr(String(payableTotal));
    }
  }, [isOpen, isPristine, method, payableTotal]);

  const tenderedNum = Number(tenderedStr) || 0;
  const splitCashPortion = Math.round(Math.max(0, payableTotal - splitCardNum) * 100) / 100;
  const changeDue = method === 'CASH' && tenderedNum > payableTotal ? Math.round((tenderedNum - payableTotal) * 100) / 100 : 0;
  const isShort = method === 'CASH' && tenderedNum + 0.001 < payableTotal;
  const isSplitInvalid = method === 'SPLIT' && (splitCardNum < 0 || splitCardNum > payableTotal);
  const isConfirmDisabled = isShort || isSplitInvalid;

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
    if (isConfirmDisabled || submittingRef.current) return;
    submittingRef.current = true;
    if (method === 'CASH') {
      onCompletePayment('CASH', payableTotal, 0, tenderedNum);
    } else if (method === 'CARD') {
      onCompletePayment('CARD', 0, payableTotal, 0);
    } else {
      onCompletePayment('SPLIT', splitCashPortion, splitCardNum, splitCashPortion);
    }
  }, [isConfirmDisabled, method, payableTotal, tenderedNum, splitCashPortion, splitCardNum, onCompletePayment]);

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
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 select-none animate-fadeIn">
      <div className="w-full max-w-[420px] rounded-2xl border border-cafe-border bg-cafe-surface shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modern Header */}
        <div className="px-5 py-4 border-b border-cafe-border/80 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey">Total</div>
            <div className="text-2xl font-black font-mono tabular-nums text-cafe-black tracking-tight">
              Rs. {payableTotal.toLocaleString()}
            </div>
            {(taxAmount > 0 || cleanDeliveryFee > 0) && (
              <div className="text-[11px] font-mono tabular-nums font-semibold text-cafe-grey">
                Net Rs. {baseNet.toLocaleString()}
                {taxAmount > 0 && ` + Tax (${activeTaxRate}%) Rs. ${taxAmount.toLocaleString()}`}
                {cleanDeliveryFee > 0 && ` + Delivery Rs. ${cleanDeliveryFee.toLocaleString()}`}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-xl border border-cafe-border bg-cafe-bg/70 flex items-center justify-center text-cafe-grey hover:text-cafe-black hover:bg-cafe-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Payment Method Selector */}
        <div className="px-5 pt-3.5 pb-2">
          <div className="grid grid-cols-3 gap-1 p-1 bg-cafe-bg/70 rounded-xl border border-cafe-border/80">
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
              className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                method === 'CASH'
                  ? 'bg-cafe-black text-cafe-bg shadow-sm'
                  : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              <Banknote className="w-4 h-4" />
              <span>Cash</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('CARD')}
              className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                method === 'CARD'
                  ? 'bg-cafe-black text-cafe-bg shadow-sm'
                  : 'text-cafe-grey hover:text-cafe-black'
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
              className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                method === 'SPLIT'
                  ? 'bg-cafe-black text-cafe-bg shadow-sm'
                  : 'text-cafe-grey hover:text-cafe-black'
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
                <div className="p-3 bg-cafe-bg/45 rounded-xl border border-cafe-border flex flex-col justify-between focus-within:border-cafe-black transition-all">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">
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
                      className="w-full text-xl font-black font-mono tabular-nums text-cafe-black bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none tracking-tight"
                      placeholder={String(grandTotal)}
                    />
                  </div>
                </div>

                {/* Change Due Readout */}
                <div
                  className={`p-3 rounded-xl border flex flex-col justify-between transition-colors ${
                    changeDue > 0
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : isShort
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-cafe-bg/45 border-cafe-border text-cafe-black'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-widest opacity-75">
                    {changeDue > 0 ? 'Change' : isShort ? 'Short' : 'Change'}
                  </span>
                  <div className="text-xl font-black font-mono tabular-nums truncate mt-1">
                    Rs. {(changeDue > 0 ? changeDue : isShort ? Math.round((payableTotal - tenderedNum) * 100) / 100 : 0).toLocaleString()}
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
                      className={`h-11 rounded-xl font-bold font-mono flex items-center justify-center transition-all select-none active:scale-95 cursor-pointer ${
                        isClear
                          ? 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-sm'
                          : isBack
                          ? 'bg-cafe-bg/70 border border-cafe-border text-cafe-black hover:bg-cafe-hover'
                          : 'bg-cafe-bg/35 border border-cafe-border text-cafe-black hover:bg-cafe-hover text-lg'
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
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-3.5">
              <div className="w-16 h-16 rounded-2xl bg-cafe-bg/70 border border-cafe-border flex items-center justify-center">
                <CreditCard className="w-8 h-8 text-cafe-mocha animate-pulse" />
              </div>
              <div>
                <h3 className="font-black text-base text-cafe-black tracking-tight">Card</h3>
                <p className="text-xs text-cafe-grey mt-0.5">Tap or swipe card</p>
              </div>
              <div className="px-5 py-2.5 rounded-xl bg-cafe-bg/50 border border-cafe-border text-xl font-black font-mono tabular-nums text-cafe-black">
                Rs. {payableTotal.toLocaleString()}
              </div>
            </div>
          )}

          {/* ================= SPLIT FLOW ================= */}
          {method === 'SPLIT' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 bg-cafe-bg/45 rounded-xl border border-cafe-border focus-within:border-cafe-black transition-all">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">
                    Card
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
                      className="w-full text-xl font-black font-mono tabular-nums text-cafe-black bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none tracking-tight"
                      placeholder="0"
                    />
                  </div>
                </div>
                <div className="p-3 bg-cafe-bg/45 rounded-xl border border-cafe-border">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">
                    Cash
                  </span>
                  <div className="text-xl font-black font-mono tabular-nums text-cafe-mocha truncate mt-1">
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
                      className={`h-11 rounded-xl font-bold font-mono flex items-center justify-center transition-all select-none active:scale-95 cursor-pointer ${
                        isClear
                          ? 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs'
                          : isBack
                          ? 'bg-cafe-bg/70 border border-cafe-border text-cafe-black hover:bg-cafe-hover'
                          : 'bg-cafe-bg/35 border border-cafe-border text-cafe-black hover:bg-cafe-hover text-base'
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
        <div className="px-5 py-3.5 bg-cafe-bg/40 border-t border-cafe-border/80 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-cafe-black text-xs font-bold transition-all active:scale-95 flex items-center justify-center cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isConfirmDisabled}
            onClick={handleConfirm}
            className={`col-span-2 h-11 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              isConfirmDisabled
                ? 'bg-rose-100 text-rose-700 border border-rose-200 cursor-not-allowed'
                : 'bg-cafe-black text-cafe-bg hover:bg-cafe-mocha active:scale-95 cursor-pointer'
            }`}
          >
            <Check className="w-4 h-4" />
            <span className="font-mono tabular-nums">
              {method === 'CASH'
                ? isShort
                  ? `Short Rs. ${(Math.round((payableTotal - tenderedNum) * 100) / 100).toLocaleString()}`
                  : `Confirm Rs. ${tenderedNum.toLocaleString()}`
                : method === 'CARD'
                ? `Charge Rs. ${payableTotal.toLocaleString()}`
                : isSplitInvalid
                ? 'Card exceeds total'
                : `Confirm Split`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
