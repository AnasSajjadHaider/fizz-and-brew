import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Banknote, AlertCircle } from 'lucide-react';
import {
  adminApi,
  VendorAccountItem,
  PurchaseInvoiceRecord,
  VendorPaymentMethodType,
} from '../../services/adminApi';

interface VendorPaymentModalProps {
  isOpen: boolean;
  vendors: VendorAccountItem[];
  initialVendorId?: string;
  initialInvoice?: PurchaseInvoiceRecord | null;
  onClose: () => void;
  onSaved: () => void;
}

function makeKey(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const VendorPaymentModal: React.FC<VendorPaymentModalProps> = ({
  isOpen,
  vendors,
  initialVendorId,
  initialInvoice,
  onClose,
  onSaved,
}) => {
  const [vendorId, setVendorId] = useState('');
  const [openBills, setOpenBills] = useState<PurchaseInvoiceRecord[]>([]);
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<VendorPaymentMethodType>('BANK_TRANSFER');
  const [referenceNo, setReferenceNo] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const wasOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    setError('');
    const targetVendor = initialInvoice?.supplierId || initialVendorId || vendors[0]?.id || '';
    setVendorId(targetVendor);
    setPurchaseInvoiceId(initialInvoice?.id || '');
    setAmount(initialInvoice ? String(initialInvoice.balanceDue) : '');
    setPaymentMethod('BANK_TRANSFER');
    setReferenceNo('');
    setPaymentDate(toLocalDateTimeInput(new Date()));
    setNotes('');
    setIdempotencyKey(`pay-${makeKey()}`);
  }, [isOpen, initialVendorId, initialInvoice, vendors]);

  useEffect(() => {
    if (!isOpen || !vendorId) return;
    adminApi
      .getPurchaseInvoices({ supplierId: vendorId, limit: 50 })
      .then((res) => {
        const unpaid = (res.invoices || []).filter(
          (b) => b.status === 'UNPAID' || b.status === 'PARTIAL'
        );
        setOpenBills(unpaid);
      })
      .catch(() => setOpenBills([]));
  }, [isOpen, vendorId]);

  if (!isOpen) return null;

  const selectedVendor = vendors.find((v) => v.id === vendorId);
  const currentBal = selectedVendor ? selectedVendor.currentBalance : 0;
  const numAmount = Number(amount) || 0;
  const resultingBal = Math.round((currentBal - numAmount) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!vendorId) {
      setError('Select a vendor.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Enter a payment amount greater than zero.');
      return;
    }

    try {
      setSaving(true);
      await adminApi.recordVendorPayment(vendorId, {
        purchaseInvoiceId: purchaseInvoiceId || null,
        amount: numAmount,
        paymentMethod,
        referenceNo: referenceNo.trim() || null,
        paymentDate: paymentDate ? new Date(paymentDate).toISOString() : undefined,
        notes: notes.trim() || null,
        idempotencyKey,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record vendor payment');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] !mt-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-cafe-border/80 pb-3">
          <div className="flex items-center gap-2">
            <Banknote size={16} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">Pay Vendor</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Vendor *
            </label>
            <select
              value={vendorId}
              disabled={Boolean(initialInvoice)}
              onChange={(e) => {
                setVendorId(e.target.value);
                setPurchaseInvoiceId('');
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black disabled:opacity-70"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.currentBalance > 0 ? `Pay Rs. ${v.currentBalance.toLocaleString()}` : v.currentBalance < 0 ? `Adv Rs. ${Math.abs(v.currentBalance).toLocaleString()}` : 'Settled'})
                </option>
              ))}
            </select>
          </div>

          {selectedVendor && (
            <div className="px-3 py-2 rounded-xl border border-cafe-border/80 bg-cafe-bg/45 flex items-center justify-between">
              <span className="text-cafe-grey font-semibold">Current Balance</span>
              <span
                className={`font-mono tabular-nums font-extrabold ${
                  currentBal > 0 ? 'text-amber-800' : currentBal < 0 ? 'text-emerald-700' : 'text-cafe-black'
                }`}
              >
                {currentBal > 0
                  ? `Payable Rs. ${currentBal.toLocaleString()}`
                  : currentBal < 0
                  ? `Advance Rs. ${Math.abs(currentBal).toLocaleString()}`
                  : 'Rs. 0 (Settled)'}
              </span>
            </div>
          )}

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Settle Bill
            </label>
            <select
              value={purchaseInvoiceId}
              onChange={(e) => {
                const billId = e.target.value;
                setPurchaseInvoiceId(billId);
                const bill = openBills.find((b) => b.id === billId);
                if (bill) setAmount(String(bill.balanceDue));
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            >
              <option value="">Auto-Settle Oldest Bills (FIFO)</option>
              {openBills.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.invoiceNumber} · Due Rs. {b.balanceDue.toLocaleString()} ({new Date(b.invoiceDate).toLocaleDateString()})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey">
                  Amount Rs. *
                </label>
                {currentBal > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(currentBal))}
                    className="text-[10px] font-extrabold text-cafe-mocha hover:underline cursor-pointer"
                  >
                    Full
                  </button>
                )}
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono tabular-nums font-bold text-sm focus:outline-hidden focus:border-cafe-black"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                Payment Mode *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as VendorPaymentMethodType)}
                className="w-full h-9 px-2 rounded-xl border border-cafe-border bg-cafe-bg/60 font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              >
                <option value="CASH_DRAWER">Cash Register Drawer</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="DIGITAL_WALLET">JazzCash / Easypaisa</option>
                <option value="OWNER_CASH">Owner Personal Cash</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                Ref / TID #
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="TID-9921 / Cheque"
                className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full h-9 px-2 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono text-[11px] focus:outline-hidden focus:border-cafe-black"
              />
            </div>
          </div>

          {numAmount > 0 && resultingBal < 0 && (
            <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-[11px] font-semibold">
              Excess payment recorded as <strong>Vendor Advance (Receivable): Rs. {Math.abs(resultingBal).toLocaleString()}</strong>
            </div>
          )}

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Note
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional memo..."
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-medium focus:outline-hidden focus:border-cafe-black"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-cafe-border/80">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-5 rounded-xl bg-cafe-black hover:bg-cafe-mocha text-cafe-bg text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Recording...' : 'Record Payment'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};

