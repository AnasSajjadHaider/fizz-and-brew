import React, { useState, useEffect, useCallback } from 'react';
import {
  Banknote,
  ShoppingCart,
  RotateCcw,
  Search,
  RefreshCw,
  Ban,
  FileDown,
  X,
} from 'lucide-react';
import {
  adminApi,
  VendorAccountItem,
  VendorAccountSummary,
  PurchaseInvoiceRecord,
  VendorPaymentRecord,
} from '../../services/adminApi';
import { PurchaseInvoiceModal } from './PurchaseInvoiceModal';
import { VendorPaymentModal } from './VendorPaymentModal';
import { VendorReturnModal } from './VendorReturnModal';
import { downloadPurchaseBillPdf } from '../../services/purchaseBillPdf';

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function methodBadge(method: string): string {
  switch (method) {
    case 'CASH_DRAWER':
      return 'Cash Drawer';
    case 'BANK_TRANSFER':
      return 'Bank';
    case 'DIGITAL_WALLET':
      return 'Wallet';
    case 'OWNER_CASH':
      return 'Owner';
    default:
      return method;
  }
}

export const VendorPaymentsTab: React.FC = () => {
  const [subView, setSubView] = useState<'BILLS' | 'PAYMENTS'>('BILLS');
  const [summary, setSummary] = useState<VendorAccountSummary | null>(null);
  const [vendors, setVendors] = useState<VendorAccountItem[]>([]);
  const [bills, setBills] = useState<PurchaseInvoiceRecord[]>([]);
  const [billsCursor, setBillsCursor] = useState<string | null>(null);
  const [payments, setPayments] = useState<VendorPaymentRecord[]>([]);
  const [paymentsCursor, setPaymentsCursor] = useState<string | null>(null);

  const [vendorFilter, setVendorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [isPurchaseOpen, setIsPurchaseOpen] = useState(false);
  const [payState, setPayState] = useState<{
    isOpen: boolean;
    vendorId?: string;
    invoice?: PurchaseInvoiceRecord | null;
  }>({ isOpen: false });
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<PurchaseInvoiceRecord | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidPassword, setVoidPassword] = useState('');
  const [voiding, setVoiding] = useState(false);

  const loadHeader = useCallback(async () => {
    try {
      const res = await adminApi.getVendorAccountsSummary();
      setSummary(res.summary);
      setVendors(res.vendors || []);
    } catch {
      // handled in data load
    }
  }, []);

  const loadData = useCallback(
    async (cursor?: string) => {
      try {
        if (!cursor) setLoading(true);
        setError('');
        if (subView === 'BILLS') {
          const res = await adminApi.getPurchaseInvoices({
            supplierId: vendorFilter || undefined,
            status: statusFilter,
            search: search.trim() || undefined,
            cursor,
            limit: 25,
          });
          setBills((prev) => (cursor ? [...prev, ...res.invoices] : res.invoices));
          setBillsCursor(res.nextCursor);
        } else {
          const res = await adminApi.getVendorPayments({
            supplierId: vendorFilter || undefined,
            paymentMethod: methodFilter,
            search: search.trim() || undefined,
            cursor,
            limit: 25,
          });
          setPayments((prev) => (cursor ? [...prev, ...res.payments] : res.payments));
          setPaymentsCursor(res.nextCursor);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load data');
      } finally {
        setLoading(false);
      }
    },
    [subView, vendorFilter, statusFilter, methodFilter, search]
  );

  useEffect(() => {
    loadHeader();
  }, [loadHeader]);

  useEffect(() => {
    const t = setTimeout(() => loadData(), search.trim() ? 200 : 0);
    return () => clearTimeout(t);
  }, [loadData, search]);

  const reloadAll = () => {
    loadHeader();
    loadData();
  };

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (voiding || !voidTarget || !voidReason.trim() || !voidPassword) return;
    try {
      setVoiding(true);
      await adminApi.voidPurchaseInvoice(voidTarget.id, {
        reason: voidReason.trim(),
        adminPassword: voidPassword,
      });
      setVoidTarget(null);
      setVoidReason('');
      setVoidPassword('');
      reloadAll();
    } catch (err: any) {
      setError(err.message || 'Void failed');
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Banknote size={18} className="text-cafe-black" />
          <h2 className="text-lg font-black tracking-tight text-cafe-black">Vendor Bills &amp; Payments</h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={reloadAll}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={vendors.length === 0}
            onClick={() => setIsReturnOpen(true)}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={13} />
            <span>Return</span>
          </button>

          <button
            type="button"
            disabled={vendors.length === 0}
            onClick={() => setPayState({ isOpen: true })}
            className="h-9 px-3.5 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Banknote size={14} />
            <span>Pay Vendor</span>
          </button>

          <button
            type="button"
            disabled={vendors.length === 0}
            onClick={() => setIsPurchaseOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ShoppingCart size={14} />
            <span>New Purchase Bill</span>
          </button>
        </div>
      </div>

      {/* Compact Account Totals Strip */}
      {summary && (
        <div className="px-4 py-2.5 rounded-2xl border border-cafe-border bg-cafe-surface flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="text-cafe-grey font-bold uppercase text-[10px] mr-1.5">To Pay:</span>
              <span className="font-mono tabular-nums font-black text-amber-900">
                Rs. {summary.totalPayable.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-cafe-grey font-bold uppercase text-[10px] mr-1.5">Advance (Receivable):</span>
              <span className="font-mono tabular-nums font-black text-emerald-800">
                Rs. {summary.totalReceivable.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-cafe-grey">
            30d Purchased: <strong className="text-cafe-black">Rs. {summary.totalPurchased30d.toLocaleString()}</strong> · Paid:{' '}
            <strong className="text-emerald-700">Rs. {summary.totalPaid30d.toLocaleString()}</strong>
          </div>
        </div>
      )}

      {/* Sub-view switcher & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSubView('BILLS')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              subView === 'BILLS' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
            }`}
          >
            Purchase Bills
          </button>
          <button
            type="button"
            onClick={() => setSubView('PAYMENTS')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              subView === 'PAYMENTS' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
            }`}
          >
            Payments History
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto">
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className="w-full sm:w-auto h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold focus:outline-hidden"
            >
              <option value="">All Vendors</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>

            {subView === 'BILLS' ? (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-auto h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold focus:outline-hidden"
              >
                <option value="ALL">Status: All</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIAL">Partial</option>
                <option value="PAID">Paid</option>
                <option value="VOIDED">Voided</option>
              </select>
            ) : (
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="w-full sm:w-auto h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold focus:outline-hidden"
              >
                <option value="ALL">Mode: All</option>
                <option value="CASH_DRAWER">Cash Drawer</option>
                <option value="BANK_TRANSFER">Bank</option>
                <option value="DIGITAL_WALLET">Wallet</option>
                <option value="OWNER_CASH">Owner</option>
              </select>
            )}
          </div>

          <div className="relative w-full sm:w-52">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
            <input
              type="text"
              placeholder={subView === 'BILLS' ? 'Search PUR-#, vendor...' : 'Search PAY-#, ref #...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Mobile Vertical Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {subView === 'BILLS' ? (
          loading && bills.length === 0 ? (
            <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey">Loading purchase bills...</div>
          ) : bills.length === 0 ? (
            <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey">No purchase bills found.</div>
          ) : (
            bills.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-extrabold text-xs text-cafe-black">{b.invoiceNumber}</div>
                    {b.vendorBillNo && <div className="text-[10px] text-cafe-grey font-mono">{b.vendorBillNo}</div>}
                    <div className="font-bold text-sm text-cafe-black mt-0.5 truncate">{b.supplierName}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                        b.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : b.status === 'PARTIAL'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : b.status === 'VOIDED'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {b.status}
                    </span>
                    {(b.returnedAmount || 0) > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono tabular-nums">
                        Ret Rs. {(b.returnedAmount || 0).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-cafe-grey line-clamp-2">
                  {b.items.map((it) => `${it.ingredientName} ${it.quantity} ${it.unitLabel}`).join(', ')}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-cafe-bg/40 p-2.5 rounded-xl border border-cafe-border/60">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Total</span>
                    <span className="font-mono tabular-nums font-bold text-cafe-black">Rs. {b.totalAmount.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Due</span>
                    <span className="font-mono tabular-nums font-bold text-amber-800">
                      {b.status === 'VOIDED' ? '—' : b.balanceDue > 0 ? `Rs. ${b.balanceDue.toLocaleString()}` : 'Rs. 0'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[10px] font-mono tabular-nums text-cafe-grey">{fmtDateTime(b.invoiceDate)}</span>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => downloadPurchaseBillPdf(b)}
                      title="Download A4 Bill PDF"
                      className="h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileDown size={13} />
                      <span>PDF</span>
                    </button>
                    {(b.status === 'UNPAID' || b.status === 'PARTIAL') && (
                      <button
                        type="button"
                        onClick={() => setPayState({ isOpen: true, vendorId: b.supplierId, invoice: b })}
                        className="h-9 px-3 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold cursor-pointer"
                      >
                        Pay
                      </button>
                    )}
                    {b.status !== 'VOIDED' && b.paidAmount === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setVoidTarget(b);
                          setVoidReason('');
                          setVoidPassword('');
                        }}
                        title="Void Bill"
                        className="w-9 h-9 rounded-xl border border-cafe-border hover:bg-red-600 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Ban size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )
        ) : loading && payments.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey">Loading payments...</div>
        ) : payments.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey">No vendor payments found.</div>
        ) : (
          payments.map((p) => (
            <div
              key={p.id}
              className="p-3.5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono font-extrabold text-xs text-cafe-black">{p.paymentNumber}</div>
                  <div className="font-bold text-sm text-cafe-black truncate">{p.supplierName}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono tabular-nums font-black text-sm text-emerald-700">
                    Rs. {p.amount.toLocaleString()}
                  </div>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-cafe-bg border border-cafe-border text-[10px] font-bold">
                    {methodBadge(p.paymentMethod)}
                  </span>
                </div>
              </div>
              <div className="text-[11px] font-mono text-cafe-grey truncate">
                {[p.invoiceNumber, p.referenceNo, p.notes].filter(Boolean).join(' · ') || 'On Account'}
              </div>
              <div className="flex items-center justify-between text-[10px] text-cafe-grey pt-1 border-t border-cafe-border/60">
                <span className="font-mono tabular-nums">{fmtDateTime(p.paymentDate)}</span>
                <span>{p.createdByName}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Table (Desktop md+) */}
      <div className="hidden md:block rounded-2xl border border-cafe-border bg-cafe-surface overflow-x-auto shadow-xs">
        {subView === 'BILLS' ? (
          loading && bills.length === 0 ? (
            <div className="p-10 text-center text-xs text-cafe-grey">Loading purchase bills...</div>
          ) : bills.length === 0 ? (
            <div className="p-10 text-center text-xs text-cafe-grey">No purchase bills found.</div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey uppercase tracking-widest text-[10px]">
                  <th className="py-3 px-4 font-bold">Bill #</th>
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-4 font-bold">Vendor</th>
                  <th className="py-3 px-4 font-bold">Items</th>
                  <th className="py-3 px-4 font-bold text-right">Total</th>
                  <th className="py-3 px-4 font-bold text-right">Due</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cafe-border/80">
                {bills.map((b) => (
                  <tr key={b.id} className="hover:bg-cafe-bg/45">
                    <td className="py-3 px-4 font-mono font-extrabold text-cafe-black whitespace-nowrap">
                      {b.invoiceNumber}
                      {b.vendorBillNo && (
                        <div className="text-[10px] text-cafe-grey font-normal">{b.vendorBillNo}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-cafe-grey font-mono tabular-nums text-[11px] whitespace-nowrap">
                      {fmtDateTime(b.invoiceDate)}
                    </td>
                    <td className="py-3 px-4 font-bold text-cafe-black">{b.supplierName}</td>
                    <td className="py-3 px-4 text-cafe-grey max-w-xs truncate">
                      {b.items.map((it) => `${it.ingredientName} ${it.quantity} ${it.unitLabel}`).join(', ')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-cafe-black">
                      Rs. {b.totalAmount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-amber-800">
                      {b.status === 'VOIDED' ? '—' : b.balanceDue > 0 ? `Rs. ${b.balanceDue.toLocaleString()}` : 'Rs. 0'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                            b.status === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : b.status === 'PARTIAL'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : b.status === 'VOIDED'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                          }`}
                        >
                          {b.status}
                        </span>
                        {(b.returnedAmount || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono tabular-nums">
                            Ret Rs. {(b.returnedAmount || 0).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadPurchaseBillPdf(b)}
                          title="Download A4 Bill PDF"
                          className="h-7 px-2 rounded-lg border border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FileDown size={12} />
                          <span>PDF</span>
                        </button>
                        {(b.status === 'UNPAID' || b.status === 'PARTIAL') && (
                          <button
                            type="button"
                            onClick={() => setPayState({ isOpen: true, vendorId: b.supplierId, invoice: b })}
                            className="h-7 px-2.5 rounded-lg bg-cafe-black text-cafe-bg text-[11px] font-bold cursor-pointer"
                          >
                            Pay
                          </button>
                        )}
                        {b.status !== 'VOIDED' && b.paidAmount === 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setVoidTarget(b);
                              setVoidReason('');
                              setVoidPassword('');
                            }}
                            title="Void Bill"
                            className="w-7 h-7 rounded-lg border border-cafe-border hover:bg-red-600 hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            <Ban size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : loading && payments.length === 0 ? (
          <div className="p-10 text-center text-xs text-cafe-grey">Loading payments...</div>
        ) : payments.length === 0 ? (
          <div className="p-10 text-center text-xs text-cafe-grey">No vendor payments found.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey uppercase tracking-widest text-[10px]">
                <th className="py-3 px-4 font-bold">Payment #</th>
                <th className="py-3 px-4 font-bold">Date</th>
                <th className="py-3 px-4 font-bold">Vendor</th>
                <th className="py-3 px-4 font-bold">Mode</th>
                <th className="py-3 px-4 font-bold">Ref / Bill</th>
                <th className="py-3 px-4 font-bold">By</th>
                <th className="py-3 px-4 font-bold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-cafe-bg/45">
                  <td className="py-3 px-4 font-mono font-extrabold text-cafe-black whitespace-nowrap">
                    {p.paymentNumber}
                  </td>
                  <td className="py-3 px-4 text-cafe-grey font-mono tabular-nums text-[11px] whitespace-nowrap">
                    {fmtDateTime(p.paymentDate)}
                  </td>
                  <td className="py-3 px-4 font-bold text-cafe-black">{p.supplierName}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-cafe-bg border border-cafe-border text-[10px] font-bold">
                      {methodBadge(p.paymentMethod)}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-cafe-grey">
                    {[p.invoiceNumber, p.referenceNo, p.notes].filter(Boolean).join(' · ') || 'On Account'}
                  </td>
                  <td className="py-3 px-4 text-cafe-grey">{p.createdByName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-black text-emerald-700">
                    Rs. {p.amount.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {((subView === 'BILLS' && billsCursor) || (subView === 'PAYMENTS' && paymentsCursor)) && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => loadData(subView === 'BILLS' ? billsCursor! : paymentsCursor!)}
            className="h-8 px-4 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold cursor-pointer"
          >
            Load More
          </button>
        </div>
      )}

      {/* Modals */}
      <PurchaseInvoiceModal
        isOpen={isPurchaseOpen}
        vendors={vendors}
        initialVendorId={vendorFilter || undefined}
        onClose={() => setIsPurchaseOpen(false)}
        onSaved={reloadAll}
      />

      <VendorPaymentModal
        isOpen={payState.isOpen}
        vendors={vendors}
        initialVendorId={payState.vendorId || vendorFilter || undefined}
        initialInvoice={payState.invoice}
        onClose={() => setPayState({ isOpen: false })}
        onSaved={reloadAll}
      />

      <VendorReturnModal
        isOpen={isReturnOpen}
        vendors={vendors}
        initialVendorId={vendorFilter || undefined}
        onClose={() => setIsReturnOpen(false)}
        onSaved={reloadAll}
      />

      {voidTarget && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmVoid}
            className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 space-y-3.5 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-cafe-border/80 pb-2.5">
              <h4 className="font-black text-sm font-mono">Void {voidTarget.invoiceNumber}</h4>
              <button type="button" onClick={() => setVoidTarget(null)} className="cursor-pointer text-cafe-grey">
                <X size={14} />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Void reason..."
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold"
            />
            <input
              type="password"
              required
              placeholder="Admin password"
              value={voidPassword}
              onChange={(e) => setVoidPassword(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="h-9 rounded-xl border border-cafe-border font-bold cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={voiding}
                className="h-9 rounded-xl bg-red-600 text-white font-bold cursor-pointer"
              >
                {voiding ? 'Voiding...' : 'Confirm Void'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

