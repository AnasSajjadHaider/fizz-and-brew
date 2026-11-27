import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Truck,
  Plus,
  ShoppingCart,
  Banknote,
  BookOpen,
  ArrowUpRight,
  ArrowDownLeft,
  Scale,
  RefreshCw,
} from 'lucide-react';
import {
  adminApi,
  VendorAccountItem,
  VendorAccountSummary,
  PurchaseInvoiceRecord,
} from '../../services/adminApi';
import { VendorFormModal } from './VendorFormModal';
import { PurchaseInvoiceModal } from './PurchaseInvoiceModal';
import { VendorPaymentModal } from './VendorPaymentModal';
import { VendorReturnModal } from './VendorReturnModal';
import { VendorAccountDrawer } from './VendorAccountDrawer';

export const VendorsTab: React.FC = () => {
  const [summary, setSummary] = useState<VendorAccountSummary | null>(null);
  const [vendors, setVendors] = useState<VendorAccountItem[]>([]);
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'ALL' | 'PAYABLE' | 'RECEIVABLE' | 'SETTLED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals & Drawer
  const [formState, setFormState] = useState<{
    isOpen: boolean;
    mode: 'CREATE' | 'EDIT' | 'OPENING';
    vendor?: VendorAccountItem | null;
  }>({ isOpen: false, mode: 'CREATE', vendor: null });
  const [purchaseModal, setPurchaseModal] = useState<{ isOpen: boolean; vendorId?: string }>({
    isOpen: false,
  });
  const [payModal, setPayModal] = useState<{
    isOpen: boolean;
    vendorId?: string;
    invoice?: PurchaseInvoiceRecord | null;
  }>({ isOpen: false });
  const [returnModal, setReturnModal] = useState<{ isOpen: boolean; vendorId?: string }>({
    isOpen: false,
  });
  const [drawerVendor, setDrawerVendor] = useState<VendorAccountItem | null>(null);

  const loadAccounts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getVendorAccountsSummary();
      setSummary(res.summary);
      setVendors(res.vendors || []);
      setDrawerVendor((prev) =>
        prev ? res.vendors.find((v) => v.id === prev.id) || null : null
      );
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to load vendor accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const filtered = vendors.filter((v) => {
    if (balanceFilter === 'PAYABLE' && v.currentBalance <= 0) return false;
    if (balanceFilter === 'RECEIVABLE' && v.currentBalance >= 0) return false;
    if (balanceFilter === 'SETTLED' && v.currentBalance !== 0) return false;

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      v.name.toLowerCase().includes(q) ||
      (v.phone || '').toLowerCase().includes(q) ||
      (v.email || '').toLowerCase().includes(q) ||
      (v.address || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Header & Global Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Truck size={18} className="text-cafe-black" />
          <h2 className="text-lg font-black tracking-tight text-cafe-black">Vendors &amp; Accounts</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-cafe-surface border border-cafe-border text-xs font-bold tabular-nums text-cafe-grey">
            {vendors.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={loadAccounts}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setFormState({ isOpen: true, mode: 'CREATE', vendor: null })}
            className="h-9 px-3.5 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>New Vendor</span>
          </button>

          <button
            type="button"
            disabled={vendors.length === 0}
            onClick={() => setPurchaseModal({ isOpen: true })}
            className="h-9 px-3.5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ShoppingCart size={14} />
            <span>Buy Stock</span>
          </button>
        </div>
      </div>

      {/* Unified Accounts Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div
          onClick={() => setBalanceFilter(balanceFilter === 'PAYABLE' ? 'ALL' : 'PAYABLE')}
          className="p-4 rounded-2xl border border-amber-300/80 bg-cafe-surface hover:bg-amber-50/40 transition-colors cursor-pointer space-y-1.5 shadow-xs"
        >
          <div className="flex items-center justify-between text-amber-900">
            <span className="text-[10px] font-extrabold uppercase tracking-widest">Payable (To Pay)</span>
            <ArrowUpRight size={15} />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-amber-900">
            Rs. {(summary?.totalPayable || 0).toLocaleString()}
          </div>
          <p className="text-[11px] text-cafe-grey tabular-nums">
            {summary?.payableVendorsCount || 0} vendors awaiting payment
          </p>
        </div>

        <div
          onClick={() => setBalanceFilter(balanceFilter === 'RECEIVABLE' ? 'ALL' : 'RECEIVABLE')}
          className="p-4 rounded-2xl border border-emerald-300/80 bg-cafe-surface hover:bg-emerald-50/40 transition-colors cursor-pointer space-y-1.5 shadow-xs"
        >
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-[10px] font-extrabold uppercase tracking-widest">Advance (To Receive)</span>
            <ArrowDownLeft size={15} />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-emerald-800">
            Rs. {(summary?.totalReceivable || 0).toLocaleString()}
          </div>
          <p className="text-[11px] text-cafe-grey tabular-nums">
            {summary?.receivableVendorsCount || 0} vendors with advance/credit
          </p>
        </div>

        <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-extrabold uppercase tracking-widest">Net Position &amp; 30d</span>
            <Scale size={15} className="text-cafe-black" />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-cafe-black">
            {(summary?.netPosition || 0) >= 0
              ? `Pay Rs. ${(summary?.netPosition || 0).toLocaleString()}`
              : `Adv Rs. ${Math.abs(summary?.netPosition || 0).toLocaleString()}`}
          </div>
          <p className="text-[11px] text-cafe-grey font-mono tabular-nums">
            30d Billed {(summary?.totalPurchased30d || 0).toLocaleString()} · Paid {(summary?.totalPaid30d || 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'PAYABLE', label: 'Payable (To Pay)' },
              { id: 'RECEIVABLE', label: 'Advance (To Receive)' },
              { id: 'SETTLED', label: 'Settled' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setBalanceFilter(f.id)}
              className={`h-8 px-3 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                balanceFilter === f.id
                  ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                  : 'bg-cafe-surface border-cafe-border text-cafe-grey hover:text-cafe-black'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            placeholder="Search vendor, phone, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
          />
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Vendor Accounts: Mobile Vertical Cards (< md) + Desktop Table (md+) */}
      <div className="md:hidden space-y-2.5">
        {loading && vendors.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey">Loading accounts...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey">No vendors match your filter.</div>
        ) : (
          filtered.map((v) => (
            <div
              key={v.id}
              onClick={() => setDrawerVendor(v)}
              className="p-3.5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-2.5 cursor-pointer hover:bg-cafe-bg/30 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-cafe-black truncate">{v.name}</div>
                  {v.address && <div className="text-[11px] text-cafe-grey truncate">{v.address}</div>}
                </div>
                <div className="font-mono tabular-nums font-extrabold text-[11px] shrink-0">
                  {v.currentBalance > 0 ? (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900">
                      Pay Rs. {v.currentBalance.toLocaleString()}
                    </span>
                  ) : v.currentBalance < 0 ? (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800">
                      Adv Rs. {Math.abs(v.currentBalance).toLocaleString()}
                    </span>
                  ) : (
                    <span className="text-cafe-grey">Settled</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono tabular-nums text-cafe-black">{v.phone || '—'}</span>
                {v.email && <span className="text-cafe-grey font-mono truncate">{v.email}</span>}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs bg-cafe-bg/40 p-2.5 rounded-xl border border-cafe-border/60">
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Open Bills</span>
                  <span className="font-bold tabular-nums text-cafe-black">{v.unpaidBillsCount}</span>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Billed</span>
                  <span className="font-mono tabular-nums text-cafe-grey font-semibold">Rs. {v.totalPurchased.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Paid</span>
                  <span className="font-mono tabular-nums text-emerald-700 font-semibold">Rs. {v.totalPaid.toLocaleString()}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-0.5" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setPurchaseModal({ isOpen: true, vendorId: v.id })}
                  title="Buy Stock"
                  className="h-9 px-2 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ShoppingCart size={12} />
                  <span>Buy</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayModal({ isOpen: true, vendorId: v.id })}
                  title="Pay Vendor"
                  className="h-9 px-2 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Banknote size={12} />
                  <span>Pay</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerVendor(v)}
                  title="Open Vendor Ledger"
                  className="h-9 px-2 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <BookOpen size={12} />
                  <span>Ledger</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Vendor Accounts Table (Desktop md+) */}
      <div className="hidden md:block rounded-2xl border border-cafe-border bg-cafe-surface overflow-x-auto shadow-xs">
        {loading && vendors.length === 0 ? (
          <div className="p-10 text-center text-xs text-cafe-grey">Loading accounts...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-cafe-grey">No vendors match your filter.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey uppercase tracking-widest text-[10px]">
                <th className="py-3 px-4 font-bold">Vendor</th>
                <th className="py-3 px-4 font-bold">Contact</th>
                <th className="py-3 px-4 font-bold">Open Bills</th>
                <th className="py-3 px-4 font-bold text-right">Billed</th>
                <th className="py-3 px-4 font-bold text-right">Paid</th>
                <th className="py-3 px-4 font-bold text-right">Account Balance</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {filtered.map((v) => (
                <tr
                  key={v.id}
                  onClick={() => setDrawerVendor(v)}
                  className="hover:bg-cafe-bg/50 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4">
                    <div className="font-bold text-cafe-black">{v.name}</div>
                    {v.address && <div className="text-[11px] text-cafe-grey truncate max-w-[200px]">{v.address}</div>}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono tabular-nums text-cafe-black">{v.phone || '—'}</div>
                    {v.email && <div className="text-[11px] text-cafe-grey font-mono">{v.email}</div>}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-cafe-bg border border-cafe-border font-bold tabular-nums">
                      {v.unpaidBillsCount}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-cafe-grey">
                    Rs. {v.totalPurchased.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    Rs. {v.totalPaid.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-extrabold">
                    {v.currentBalance > 0 ? (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900">
                        Pay Rs. {v.currentBalance.toLocaleString()}
                      </span>
                    ) : v.currentBalance < 0 ? (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800">
                        Adv Rs. {Math.abs(v.currentBalance).toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-cafe-grey">Settled</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setPurchaseModal({ isOpen: true, vendorId: v.id })}
                        title="Buy Stock"
                        className="h-7 px-2 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingCart size={11} />
                        <span>Buy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayModal({ isOpen: true, vendorId: v.id })}
                        title="Pay Vendor"
                        className="h-7 px-2 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Banknote size={11} />
                        <span>Pay</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerVendor(v)}
                        title="Open Vendor Ledger"
                        className="h-7 px-2 rounded-lg bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <BookOpen size={11} />
                        <span>Ledger</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modals & Ledger Drawer */}
      <VendorFormModal
        isOpen={formState.isOpen}
        mode={formState.mode}
        vendor={formState.vendor}
        onClose={() => setFormState({ isOpen: false, mode: 'CREATE', vendor: null })}
        onSaved={loadAccounts}
      />

      <PurchaseInvoiceModal
        isOpen={purchaseModal.isOpen}
        vendors={vendors}
        initialVendorId={purchaseModal.vendorId}
        onClose={() => setPurchaseModal({ isOpen: false })}
        onSaved={loadAccounts}
      />

      <VendorPaymentModal
        isOpen={payModal.isOpen}
        vendors={vendors}
        initialVendorId={payModal.vendorId}
        initialInvoice={payModal.invoice}
        onClose={() => setPayModal({ isOpen: false })}
        onSaved={loadAccounts}
      />

      <VendorReturnModal
        isOpen={returnModal.isOpen}
        vendors={vendors}
        initialVendorId={returnModal.vendorId}
        onClose={() => setReturnModal({ isOpen: false })}
        onSaved={loadAccounts}
      />

      <VendorAccountDrawer
        vendor={drawerVendor}
        isOpen={Boolean(drawerVendor)}
        onClose={() => setDrawerVendor(null)}
        onRefreshAccounts={loadAccounts}
        onOpenPurchase={(vendorId) => setPurchaseModal({ isOpen: true, vendorId })}
        onOpenPay={(vendorId, invoice) => setPayModal({ isOpen: true, vendorId, invoice })}
        onOpenReturn={(vendorId) => setReturnModal({ isOpen: true, vendorId })}
        onOpenEdit={(v) => setFormState({ isOpen: true, mode: 'EDIT', vendor: v })}
        onOpenOpeningBalance={(v) => setFormState({ isOpen: true, mode: 'OPENING', vendor: v })}
      />
    </div>
  );
};
