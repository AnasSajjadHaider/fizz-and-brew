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
  type: 'RECEIPT' | 'KOT';
  onClose: () => void;
  onPrinted?: () => void;
}

export const ThermalSlipModal: React.FC<ThermalSlipModalProps> = ({
  isOpen,
  orderId,
  initialText = '',
  receiptData,
  type,
  onClose,
  onPrinted,
}) => {
  const [width, setWidth] = useState<PaperWidth>(() => {
    try {
      const saved = localStorage.getItem('fizz_receipt_paper_width');
      return saved === '58' ? 58 : 80;
    } catch {
      return 80;
    }
  });
  const [slipText, setSlipText] = useState<string>(() => {
    if (receiptData) {
      const saved = (() => {
        try {
          return localStorage.getItem('fizz_receipt_paper_width') === '58' ? 58 : 80;
        } catch {
          return 80;
        }
      })();
      return type === 'KOT'
        ? formatKotText(receiptData, saved as PaperWidth)
        : formatReceiptText(receiptData, saved as PaperWidth);
    }
    return initialText;
  });
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [printedSuccess, setPrintedSuccess] = useState<boolean>(false);

  const handleWidthChange = (newWidth: PaperWidth) => {
    setWidth(newWidth);
    try {
      localStorage.setItem('fizz_receipt_paper_width', String(newWidth));
    } catch (e) {
      // ignore
    }

    // Zero-flicker instant synchronous formatting
    if (receiptData) {
      const updated =
        type === 'KOT'
          ? formatKotText(receiptData, newWidth)
          : formatReceiptText(receiptData, newWidth);
      setSlipText(updated);
    } else if (orderId) {
      const fetchSlip = async () => {
        try {
          const res =
            type === 'KOT'
              ? await api.getOrderKOTPrint(orderId, newWidth)
              : await api.getOrderReceiptPrint(orderId, newWidth);
          setSlipText(res.text);
        } catch (err) {
          console.error('Failed to load slip text:', err);
        }
      };
      fetchSlip();
    }
  };

  // Keep slipText in sync when modal opens or receiptData changes
  useEffect(() => {
    if (!isOpen) {
      setPrintedSuccess(false);
      return;
    }

    if (receiptData) {
      const updated =
        type === 'KOT'
          ? formatKotText(receiptData, width)
          : formatReceiptText(receiptData, width);
      setSlipText(updated);
      return;
    }

    if (initialText) {
      setSlipText(initialText);
      return;
    }

    if (orderId) {
      const fetchSlip = async () => {
        try {
          if (type === 'KOT') {
            const res = await api.getOrderKOTPrint(orderId, width);
            setSlipText(res.text);
          } else {
            const res = await api.getOrderReceiptPrint(orderId, width);
            setSlipText(res.text);
          }
        } catch (err) {
          console.error('Failed to load slip text:', err);
        }
      };
      fetchSlip();
    }
  }, [isOpen, orderId, width, type, receiptData, initialText]);

  // Handle single-click print
  const handlePrint = async () => {
    if (!orderId && !slipText) return;
    setIsPrinting(true);
    try {
      if (orderId) {
        if (type === 'KOT') {
          await printService.printKOT(orderId, width);
        } else {
          await printService.printReceipt(orderId, width);
        }
      } else {
        printService.printViaIframe(slipText, width);
      }
      setPrintedSuccess(true);
      if (onPrinted) onPrinted();
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err) {
      console.error('Print error:', err);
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
  }, [isOpen, orderId, slipText, width]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-xl border border-cafe-border bg-cafe-bg shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        {/* Modal Header */}
        <div className="h-12 px-4 border-b border-cafe-border bg-cafe-surface flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Printer size={16} className="text-cafe-black" />
            <h3 className="font-extrabold text-sm tracking-tight">
              {type === 'KOT' ? 'Kitchen Token (KOT)' : 'Customer Receipt'}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {/* Paper Width Toggle */}
            <div className="flex items-center rounded border border-cafe-border bg-cafe-bg p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => handleWidthChange(80)}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                  width === 80 ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                }`}
              >
                80mm
              </button>
              <button
                type="button"
                onClick={() => handleWidthChange(58)}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                  width === 58 ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                }`}
              >
                58mm
              </button>
            </div>

            <button
              onClick={onClose}
              className="w-7 h-7 rounded flex items-center justify-center hover:bg-cafe-hover text-cafe-grey hover:text-cafe-black cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Thermal Slip Body - Authentic Paper Style */}
        <div className="p-4 overflow-y-auto flex-1 flex justify-center bg-zinc-200/60">
          <div
            className={`bg-white text-black p-4 font-mono text-[11px] leading-tight tracking-normal shadow-lg border border-zinc-300 rounded whitespace-pre overflow-x-hidden select-text shrink-0 transition-all duration-150 ${
              width === 58 ? 'w-[290px]' : 'w-[380px]'
            }`}
          >
            {/* Dashed paper cut indicator */}
            <div className="border-b border-dashed border-zinc-400 pb-2 mb-2 text-center text-[10px] text-zinc-400">
              - - - - - THERMAL SLIP - - - - -
            </div>

            {slipText || 'Loading slip layout...'}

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
            Done (Esc)
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isPrinting}
            className={`flex-1 h-10 px-4 rounded text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              printedSuccess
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
                <span>Print (Enter)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

