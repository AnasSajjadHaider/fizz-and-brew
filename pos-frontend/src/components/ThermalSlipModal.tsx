import React, { useState, useEffect } from 'react';
import { Printer, Check, X } from 'lucide-react';
import { printService, PaperWidth } from '../services/printService';
import { formatReceiptText, formatKotText } from '../services/receiptFormatter';
import { api } from '../services/api';

interface ThermalSlipModalProps {
  isOpen: boolean;
  orderId?: string;
  initialText?: string;
  receiptData?: any;
  title?: string;
  type: 'RECEIPT' | 'KOT';
  includeKot?: boolean;
  onClose: () => void;
  onPrinted?: () => void;
}

export const ThermalSlipModal: React.FC<ThermalSlipModalProps> = ({
  isOpen,
  orderId,
  initialText = '',
  receiptData,
  title,
  type,
  includeKot = false,
  onClose,
  onPrinted,
}) => {
  const width: PaperWidth = 80;

  const getReceiptSection = (data: any): string => formatReceiptText(data, width);
  const getKotSection = (data: any): string =>
    formatKotText({ ...data, tokenNumber: data.tokenNumber ?? data.dailyTokenNumber }, width);

  const [slipText, setSlipText] = useState<string>(() => {
    if (receiptData) {
      return type === 'KOT' ? getKotSection(receiptData) : getReceiptSection(receiptData);
    }
    return initialText;
  });
  const [kotText, setKotText] = useState<string>(() => {
    if (receiptData && type === 'RECEIPT' && includeKot) {
      return getKotSection(receiptData);
    }
    return '';
  });
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [printedSuccess, setPrintedSuccess] = useState<boolean>(false);
  const [printError, setPrintError] = useState<string>('');

  // Keep slipText in sync when modal opens or receiptData changes
  useEffect(() => {
    if (!isOpen) {
      setPrintedSuccess(false);
      setPrintError('');
      return;
    }

    if (receiptData) {
      if (type === 'KOT') {
        setSlipText(getKotSection(receiptData));
        setKotText('');
      } else {
        setSlipText(getReceiptSection(receiptData));
        setKotText(includeKot ? getKotSection(receiptData) : '');
      }
      return;
    }

    if (initialText) {
      setSlipText(initialText);
      setKotText('');
      return;
    }

    if (orderId) {
      setSlipText('');
      setKotText('');
      const fetchSlip = async () => {
        try {
          if (type === 'KOT') {
            const res = await api.getOrderKOTPrint(orderId, width);
            setSlipText(res.text);
            setKotText('');
          } else {
            const res = await api.getOrderReceiptPrint(orderId, width);
            setSlipText(res.text);
            if (includeKot && res.printData) {
              setKotText(getKotSection(res.printData));
            } else {
              setKotText('');
            }
          }
        } catch (err) {
          console.error('Failed to load slip text:', err);
        }
      };
      fetchSlip();
    }
  }, [isOpen, orderId, type, includeKot, receiptData, initialText]);

  // Handle single-click print
  const handlePrint = async () => {
    if (isPrinting || (!orderId && !slipText)) return;
    setIsPrinting(true);
    setPrintError('');
    try {
      let printOk = true;
      let errMsg = '';
      if (orderId) {
        const res =
          type === 'KOT'
            ? await printService.printKOT(orderId, width)
            : includeKot
            ? await printService.printReceiptWithKOT(orderId, width)
            : await printService.printReceipt(orderId, width);
        if (res && res.success === false) {
          printOk = false;
          errMsg = res.message || 'Printer failed to print slip';
        }
      } else {
        printService.printViaIframe(slipText, width);
      }

      if (!printOk) {
        setPrintError(errMsg);
        return;
      }

      setPrintedSuccess(true);
      if (onPrinted) onPrinted();
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      console.error('Print error:', err);
      setPrintError(err?.message || 'Failed to print slip');
    } finally {
      setIsPrinting(false);
    }
  };

  // Keyboard shortcuts: Enter to print, Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handlePrint();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-xl border border-cafe-border bg-cafe-bg shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        {/* Modal Header */}
        <div className="h-12 px-4 border-b border-cafe-border bg-cafe-surface flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Printer size={16} className="text-cafe-black" />
            <h3 className="font-extrabold text-sm tracking-tight">
              {title || (type === 'KOT' ? 'Kitchen Token (KOT)' : receiptData?.isUnpaid ? 'Unpaid Customer Bill' : 'Customer Receipt')}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="w-7 h-7 rounded flex items-center justify-center hover:bg-cafe-hover text-cafe-grey hover:text-cafe-black cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Thermal Slip Body - Authentic 80mm Paper Style */}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col items-center gap-3 bg-zinc-200/60">
          {printError && (
            <div className="w-full rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {printError}
            </div>
          )}
          <div className="bg-white text-black px-5 py-4 font-mono text-[11px] leading-tight tracking-normal shadow-lg border border-zinc-300 rounded whitespace-pre overflow-x-hidden select-text shrink-0 w-fit max-w-full">
            {/* Dashed paper cut indicator */}
            <div className="border-b border-dashed border-zinc-400 pb-2 mb-2 text-center text-[10px] text-zinc-400">
              - - - - - THERMAL SLIP - - - - -
            </div>

            <img
              src="/logo.png"
              alt="Fizz & Brew"
              className="h-12 w-auto mx-auto mb-1.5 object-contain grayscale contrast-150"
            />
            {slipText || 'Loading slip layout...'}

            {kotText && (
              <>
                <div className="border-t border-dashed border-zinc-400 my-3 pt-3">
                  <img
                    src="/logo.png"
                    alt="Fizz & Brew"
                    className="h-11 w-auto mx-auto mb-1.5 object-contain grayscale contrast-150"
                  />
                  {kotText}
                </div>
              </>
            )}

            <div className="border-t border-dashed border-zinc-400 pt-2 mt-2 text-center text-[10px] text-zinc-400">
              - - - - - - - END - - - - - - -
            </div>
          </div>
        </div>

        {/* Modal Actions Footer */}
        <div className="p-3 border-t border-cafe-border bg-cafe-surface flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isPrinting || (!orderId && !slipText)}
            className={`flex-1 h-10 px-4 rounded text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${printedSuccess
                ? 'bg-green-600 text-white'
                : 'bg-cafe-black text-cafe-bg hover:opacity-90 active:scale-[0.99]'
              }`}
          >
            {printedSuccess ? (
              <>
                <Check size={16} />
                <span>Printed!</span>
              </>
            ) : (
              <>
                <Printer size={16} className={isPrinting ? 'animate-pulse' : ''} />
                <span>Print</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};


