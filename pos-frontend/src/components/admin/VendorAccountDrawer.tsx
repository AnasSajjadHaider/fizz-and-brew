import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Printer,
  FileDown,
  ShoppingCart,
  Banknote,
  RotateCcw,
  Edit3,
  Scale,
  Ban,
  AlertCircle,
} from 'lucide-react';
import {
  adminApi,
  VendorAccountItem,
  VendorLedgerResponse,
  VendorLedgerEntryItem,
  PurchaseInvoiceRecord,
} from '../../services/adminApi';
import { downloadPurchaseBillPdf } from '../../services/purchaseBillPdf';

interface VendorAccountDrawerProps {
  vendor: VendorAccountItem | null;
  isOpen: boolean;
  onClose: () => void;
  onRefreshAccounts: () => void;
  onOpenPurchase: (vendorId: string) => void;
  onOpenPay: (vendorId: string, invoice?: PurchaseInvoiceRecord | null) => void;
  onOpenReturn: (vendorId: string) => void;
  onOpenEdit: (vendor: VendorAccountItem) => void;
  onOpenOpeningBalance: (vendor: VendorAccountItem) => void;
}

function fmtMoney(n: number): string {
  return `Rs. ${Math.abs(n).toLocaleString()}`;
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const VendorAccountDrawer: React.FC<VendorAccountDrawerProps> = ({
  vendor,
  isOpen,
  onClose,
  onRefreshAccounts,
  onOpenPurchase,
  onOpenPay,
  onOpenReturn,
  onOpenEdit,
  onOpenOpeningBalance,
}) => {
  const [innerTab, setInnerTab] = useState<'LEDGER' | 'BILLS' | 'ITEMS'>('LEDGER');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [ledgerData, setLedgerData] = useState<VendorLedgerResponse | null>(null);
  const [entries, setEntries] = useState<VendorLedgerEntryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [bills, setBills] = useState<PurchaseInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  // Void Modal state
  const [voidTarget, setVoidTarget] = useState<PurchaseInvoiceRecord | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidPassword, setVoidPassword] = useState('');
  const [voiding, setVoiding] = useState(false);

  const vendorId = vendor?.id ?? null;

  const loadLedger = useCallback(
    async (cursor?: string) => {
      if (!vendorId) return;
      if (cursor) setLoadingMore(true);
      else setLoading(true);
      setError('');
      try {
        const isFilteredOrPaged = Boolean(cursor || fromDate || toDate || typeFilter !== 'ALL');
        const res = await adminApi.getVendorLedger(vendorId, {
          from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
          to: toDate ? new Date(`${toDate}T23:59:59.999`).toISOString() : undefined,
          type: typeFilter,
          cursor,
          limit: 30,
          includeItems: isFilteredOrPaged ? '0' : '1',
        });
        setLedgerData((prev) =>
          isFilteredOrPaged && prev
            ? {
                ...res,
                vendor: {
                  ...res.vendor,
                  linkedItems: prev.vendor.linkedItems,
                  legacyStockLogs: prev.vendor.legacyStockLogs,
                },
              }
            : res
        );
        setEntries((prev) => (cursor ? [...prev, ...res.entries] : res.entries));
        setNextCursor(res.nextCursor);
      } catch (err: any) {
        setError(err.message || 'Failed to load vendor ledger');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [vendorId, fromDate, toDate, typeFilter]
  );

  const loadBills = useCallback(async () => {
    if (!vendorId) return;
    try {
      const res = await adminApi.getPurchaseInvoices({ supplierId: vendorId, limit: 40 });
      setBills(res.invoices || []);
    } catch {
      setBills([]);
    }
  }, [vendorId]);

  useEffect(() => {
    if (isOpen && vendorId) {
      loadLedger();
      loadBills();
    }
  }, [isOpen, vendorId, loadLedger, loadBills]);

  if (!isOpen || !vendor) return null;

  const liveBalance = ledgerData?.vendor.currentBalance ?? vendor.currentBalance;

  const escapeHtml = (val: string | number | null | undefined): string =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const handlePrintLedger = () => {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    const rowsHtml = entries
      .map(
        (e) => `
      <tr>
        <td>${escapeHtml(new Date(e.entryDate).toLocaleDateString('en-PK'))}</td>
        <td>${escapeHtml(e.refNumber)}</td>
        <td>${escapeHtml(e.narration)}</td>
        <td style="text-align:right">${e.debit > 0 ? e.debit.toLocaleString() : '—'}</td>
        <td style="text-align:right">${e.credit > 0 ? e.credit.toLocaleString() : '—'}</td>
        <td style="text-align:right;font-weight:700">${e.balanceAfter.toLocaleString()}</td>
      </tr>`
      )
      .join('');
    win.document.write(`
      <html><head><title>Ledger - ${escapeHtml(vendor.name)}</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 24px; color: #111; }
        h2 { margin: 0 0 4px 0; }
        .meta { color: #555; font-size: 12px; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border-bottom: 1px solid #ddd; padding: 8px 6px; text-align: left; }
        th { background: #f5f3ef; text-transform: uppercase; font-size: 10px; }
      </style></head><body>
      <h2>Fizz &amp; Brew — Vendor Ledger Statement</h2>
      <div class="meta"><strong>${escapeHtml(vendor.name)}</strong> ${vendor.phone ? '· ' + escapeHtml(vendor.phone) : ''} · Balance: ${liveBalance > 0 ? 'Payable Rs. ' + liveBalance.toLocaleString() : liveBalance < 0 ? 'Advance Rs. ' + Math.abs(liveBalance).toLocaleString() : 'Settled (Rs. 0)'}</div>
      <table>
        <thead><tr><th>Date</th><th>Ref #</th><th>Particulars</th><th style="text-align:right">Debit (Paid)</th><th style="text-align:right">Credit (Bill)</th><th style="text-align:right">Balance</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget || !voidReason.trim() || !voidPassword) return;
    try {
      setVoiding(true);
      setError('');
      await adminApi.voidPurchaseInvoice(voidTarget.id, {
        reason: voidReason.trim(),
        adminPassword: voidPassword,
      });
      setVoidTarget(null);
      setVoidReason('');
      setVoidPassword('');
      await Promise.all([loadLedger(), loadBills()]);
      onRefreshAccounts();
    } catch (err: any) {
      setError(err.message || 'Void failed');
    } finally {
      setVoiding(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 !mt-0 bg-black/55 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-4xl h-full bg-cafe-surface border-l border-cafe-border shadow-2xl flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-cafe-border bg-cafe-bg/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-base font-black tracking-tight text-cafe-black truncate">{vendor.name}</h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-extrabold border ${
                  liveBalance > 0
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : liveBalance < 0
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-zinc-100 text-zinc-700 border-zinc-300'
                }`}
              >
                {liveBalance > 0
                  ? `Payable (To Pay): ${fmtMoney(liveBalance)}`
                  : liveBalance < 0
                  ? `Advance (To Receive): ${fmtMoney(liveBalance)}`
                  : 'Settled: Rs. 0'}
              </span>
            </div>
            <p className="text-[11px] text-cafe-grey mt-0.5 truncate">
              {[vendor.phone, vendor.email, vendor.address].filter(Boolean).join(' · ') || 'No contact info'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenPurchase(vendor.id)}
              className="h-8 px-3 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingCart size={13} />
              <span>Buy</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPay(vendor.id, null)}
              className="h-8 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer"
            >
              <Banknote size={13} />
              <span>Pay</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenReturn(vendor.id)}
              className="h-8 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Return</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenOpeningBalance(vendor)}
              title="Opening Balance"
              className="h-8 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-grey hover:text-cafe-black flex items-center gap-1 cursor-pointer"
            >
              <Scale size={13} />
            </button>
            <button
              type="button"
              onClick={() => onOpenEdit(vendor)}
              title="Edit Vendor"
              className="h-8 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-grey hover:text-cafe-black flex items-center gap-1 cursor-pointer"
            >
              <Edit3 size={13} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Drawer"
              className="w-8 h-8 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 py-2.5 border-b border-cafe-border/80 bg-cafe-surface flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 p-0.5 rounded-xl border border-cafe-border bg-cafe-bg/70 text-xs font-bold">
            {(
              [
                { id: 'LEDGER', label: 'Date-Wise Ledger' },
                { id: 'BILLS', label: `Purchase Bills (${bills.length})` },
                { id: 'ITEMS', label: `Items (${ledgerData?.vendor.linkedItems.length ?? vendor.linkedItemsCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInnerTab(t.id)}
                className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${
                  innerTab === t.id ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {innerTab === 'LEDGER' && (
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 px-2 rounded-lg border border-cafe-border bg-cafe-bg/60 font-mono text-[11px]"
              />
              <span className="text-cafe-grey">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 px-2 rounded-lg border border-cafe-border bg-cafe-bg/60 font-mono text-[11px]"
              />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-8 px-2 rounded-lg border border-cafe-border bg-cafe-bg/60 font-bold text-[11px]"
              >
                <option value="ALL">All Entries</option>
                <option value="PURCHASE">Purchases</option>
                <option value="PAYMENT">Payments</option>
                <option value="RETURN">Returns</option>
                <option value="OPENING">Opening</option>
                <option value="VOID">Void</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  adminApi.downloadVendorLedgerCsv(vendor.id, vendor.name, {
                    from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
                    to: toDate ? new Date(`${toDate}T23:59:59.999`).toISOString() : undefined,
                    type: typeFilter,
                  })
                }
                title="Export CSV"
                className="h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface hover:bg-cafe-hover font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download size={12} />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={handlePrintLedger}
                title="Print Statement"
                className="h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface hover:bg-cafe-hover font-bold flex items-center gap-1 cursor-pointer"
              >
                <Printer size={12} />
                <span>Print</span>
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs bg-cafe-bg/30">
          {error && (
            <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 font-semibold flex items-center gap-2">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          {innerTab === 'LEDGER' && (
            <>
              {ledgerData && (
                <div className={`grid grid-cols-2 ${typeFilter === 'ALL' ? 'sm:grid-cols-4' : 'sm:grid-cols-2'} gap-2.5`}>
                  {typeFilter === 'ALL' && (
                    <div className="p-3 rounded-xl border border-cafe-border bg-cafe-surface">
                      <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Opening</span>
                      <span className="font-mono tabular-nums font-extrabold text-sm text-cafe-black">
                        {ledgerData.period.openingBalance < 0 ? '-' : ''}
                        {fmtMoney(ledgerData.period.openingBalance)}
                      </span>
                    </div>
                  )}
                  <div className="p-3 rounded-xl border border-cafe-border bg-cafe-surface">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">
                      {typeFilter === 'ALL' ? 'Credit (Purchased)' : 'Filtered Credit'}
                    </span>
                    <span className="font-mono tabular-nums font-extrabold text-sm text-amber-800">
                      +{fmtMoney(ledgerData.period.periodCredit)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl border border-cafe-border bg-cafe-surface">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">
                      {typeFilter === 'ALL' ? 'Debit (Paid/Ret)' : 'Filtered Debit'}
                    </span>
                    <span className="font-mono tabular-nums font-extrabold text-sm text-emerald-700">
                      -{fmtMoney(ledgerData.period.periodDebit)}
                    </span>
                  </div>
                  {typeFilter === 'ALL' && (
                    <div className="p-3 rounded-xl border border-cafe-black/60 bg-cafe-surface">
                      <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Closing Balance</span>
                      <span className="font-mono tabular-nums font-black text-sm text-cafe-black">
                        {ledgerData.period.closingBalance > 0
                          ? `Pay ${fmtMoney(ledgerData.period.closingBalance)}`
                          : ledgerData.period.closingBalance < 0
                          ? `Adv ${fmtMoney(ledgerData.period.closingBalance)}`
                          : 'Rs. 0'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-cafe-border bg-cafe-surface overflow-x-auto shadow-xs">
                {loading && entries.length === 0 ? (
                  <div className="p-10 text-center text-cafe-grey">Loading ledger entries...</div>
                ) : entries.length === 0 ? (
                  <div className="p-10 text-center text-cafe-grey">No ledger entries in this range.</div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey uppercase tracking-widest text-[10px]">
                        <th className="py-2.5 px-3 font-bold">Date</th>
                        <th className="py-2.5 px-3 font-bold">Ref #</th>
                        <th className="py-2.5 px-3 font-bold">Particulars (Narration)</th>
                        <th className="py-2.5 px-3 font-bold text-right">Debit</th>
                        <th className="py-2.5 px-3 font-bold text-right">Credit</th>
                        <th className="py-2.5 px-3 font-bold text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cafe-border/80">
                      {entries.map((e) => (
                        <tr key={e.id} className="hover:bg-cafe-bg/45">
                          <td className="py-2.5 px-3 text-cafe-grey font-mono tabular-nums whitespace-nowrap text-[11px]">
                            {fmtDateTime(e.entryDate)}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-cafe-black whitespace-nowrap">
                            {e.refNumber}
                          </td>
                          <td className="py-2.5 px-3 text-cafe-black font-medium max-w-xs truncate" title={e.narration}>
                            {e.narration}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                            {e.debit > 0 ? fmtMoney(e.debit) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-800 whitespace-nowrap">
                            {e.credit > 0 ? fmtMoney(e.credit) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-extrabold whitespace-nowrap">
                            <span className={e.balanceAfter < 0 ? 'text-emerald-700' : 'text-cafe-black'}>
                              {e.balanceAfter > 0
                                ? `${fmtMoney(e.balanceAfter)} Cr`
                                : e.balanceAfter < 0
                                ? `${fmtMoney(e.balanceAfter)} Adv`
                                : 'Rs. 0'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {nextCursor && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => loadLedger(nextCursor)}
                    className="h-8 px-4 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold cursor-pointer"
                  >
                    {loadingMore ? 'Loading...' : 'Load Older Entries'}
                  </button>
                </div>
              )}
            </>
          )}

          {innerTab === 'BILLS' && (
            <div className="space-y-2.5">
              {bills.length === 0 ? (
                <div className="p-10 text-center text-cafe-grey bg-cafe-surface rounded-2xl border border-cafe-border">
                  No purchase bills yet.
                </div>
              ) : (
                bills.map((b) => (
                  <div key={b.id} className="p-3.5 rounded-xl border border-cafe-border bg-cafe-surface flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-cafe-black">{b.invoiceNumber}</span>
                        {b.vendorBillNo && (
                          <span className="px-1.5 py-0.5 rounded-md bg-cafe-bg border border-cafe-border font-mono text-[10px]">
                            {b.vendorBillNo}
                          </span>
                        )}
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
                        <span className="text-[11px] text-cafe-grey tabular-nums">{fmtDateTime(b.invoiceDate)}</span>
                      </div>
                      <div className="text-[11px] text-cafe-grey truncate">
                        {b.items.map((it) => `${it.ingredientName} ${it.quantity} ${it.unitLabel}`).join(', ')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-black text-cafe-black">Rs. {b.totalAmount.toLocaleString()}</div>
                        {(b.returnedAmount || 0) > 0 && (
                          <div className="text-[10px] font-bold text-indigo-700">
                            Returned: Rs. {(b.returnedAmount || 0).toLocaleString()}
                          </div>
                        )}
                        {b.balanceDue > 0 && b.status !== 'VOIDED' && (
                          <div className="text-[10px] font-bold text-amber-800">Due: Rs. {b.balanceDue.toLocaleString()}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadPurchaseBillPdf(b)}
                        title="Download A4 Bill PDF"
                        className="h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileDown size={12} />
                        <span>PDF</span>
                      </button>
                      {(b.status === 'UNPAID' || b.status === 'PARTIAL') && (
                        <button
                          type="button"
                          onClick={() => onOpenPay(vendor.id, b)}
                          className="h-8 px-2.5 rounded-lg bg-cafe-black text-cafe-bg text-[11px] font-bold cursor-pointer"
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
                          className="w-8 h-8 rounded-lg border border-cafe-border hover:bg-red-600 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <Ban size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {innerTab === 'ITEMS' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
                  Linked Inventory Items ({ledgerData?.vendor.linkedItems.length || 0})
                </div>
                {!ledgerData?.vendor.linkedItems.length ? (
                  <p className="text-cafe-grey">No linked items yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {ledgerData.vendor.linkedItems.map((it) => (
                      <span
                        key={it.id}
                        className="px-2.5 py-1 rounded-lg bg-cafe-bg/60 border border-cafe-border font-semibold tabular-nums"
                      >
                        {it.name} · {it.currentStock.toLocaleString()} {it.unit}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {ledgerData && ledgerData.vendor.legacyStockLogs.length > 0 && (
                <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-2">
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
                    Pre-Ledger / Stock History ({ledgerData.vendor.legacyStockLogs.length})
                  </div>
                  <div className="divide-y divide-cafe-border/70">
                    {ledgerData.vendor.legacyStockLogs.map((l) => (
                      <div key={l.id} className="py-2 flex items-center justify-between text-[11px]">
                        <div>
                          <span className="font-bold text-cafe-black">{l.ingredientName}</span>
                          <span className="text-cafe-grey ml-2">{l.reason || l.type} · {l.userName}</span>
                        </div>
                        <span className="font-mono tabular-nums font-bold">
                          {l.quantityDelta >= 0 ? '+' : ''}
                          {l.quantityDelta.toLocaleString()} {l.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Void Confirmation Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4">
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
    </div>,
    document.body
  );
};

