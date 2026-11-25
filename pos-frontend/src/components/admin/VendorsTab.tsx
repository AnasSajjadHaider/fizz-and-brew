import React, { useEffect, useState } from 'react';
import { Search, Truck, Plus, Eye, ChevronDown, ChevronRight } from 'lucide-react';
import { api } from '../../services/api';
import { SuppliersModal } from './SuppliersModal';

interface VendorPurchase {
  id: string;
  type: string;
  ingredientName: string;
  unit: string;
  quantityDelta: number;
  unitCost: number | null;
  totalCost: number | null;
  reason: string | null;
  userName: string;
  createdAt: string;
}

interface VendorRecord {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  createdAt?: string;
  linkedItems?: Array<{
    id: string;
    name: string;
    sku: string;
    unit: string;
    currentStock: number;
  }>;
  purchasesCount?: number;
  totalSpent?: number;
  lastPurchaseAt?: string | null;
  purchases?: VendorPurchase[];
}

export const VendorsTab: React.FC = () => {
  const [vendors, setVendors] = useState<VendorRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const loadVendors = async () => {
    try {
      setLoading(true);
      const res = await api.getSuppliers();
      setVendors(res.suppliers || []);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to load vendors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendors();
  }, []);

  const filtered = vendors.filter((v) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      v.name.toLowerCase().includes(q) ||
      (v.phone || '').toLowerCase().includes(q) ||
      (v.address || '').toLowerCase().includes(q)
    );
  });

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Truck size={17} className="text-cafe-black" />
          <h2 className="text-lg font-black tracking-tight text-cafe-black">Vendors</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-cafe-surface border border-cafe-border text-xs font-bold tabular-nums text-cafe-grey">
            {vendors.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
            <input
              type="text"
              placeholder="Search vendor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Vendor</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-cafe-border bg-cafe-surface overflow-x-auto shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-xs text-cafe-grey">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-cafe-grey">No vendors.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey uppercase tracking-widest text-[10px]">
                <th className="py-3 px-4 w-8"></th>
                <th className="py-3 px-4 font-bold">Vendor</th>
                <th className="py-3 px-4 font-bold">Phone</th>
                <th className="py-3 px-4 font-bold">Items</th>
                <th className="py-3 px-4 font-bold">Deliveries</th>
                <th className="py-3 px-4 font-bold">Spent</th>
                <th className="py-3 px-4 font-bold">Last</th>
                <th className="py-3 px-4 font-bold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {filtered.map((v) => {
                const isExpanded = expandedId === v.id;
                const linkedItems = v.linkedItems || [];
                const purchases = v.purchases || [];

                return (
                  <React.Fragment key={v.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : v.id)}
                      className="hover:bg-cafe-bg/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 text-cafe-grey">
                        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-cafe-black">{v.name}</div>
                        {v.address && <div className="text-[11px] text-cafe-grey">{v.address}</div>}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-cafe-black">{v.phone || '—'}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-cafe-bg border border-cafe-border font-bold tabular-nums text-cafe-black">
                          {linkedItems.length}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold tabular-nums text-cafe-black">{v.purchasesCount || 0}</td>
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-cafe-black">
                        Rs. {(v.totalSpent || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-cafe-grey tabular-nums">{formatDate(v.lastPurchaseAt)}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedId(isExpanded ? null : v.id);
                          }}
                          title="Purchases"
                          aria-label="View Vendor Purchases"
                          className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Eye size={13} />
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-cafe-bg/45">
                        <td colSpan={8} className="px-5 py-4 border-t border-dashed border-cafe-border space-y-3">
                          {/* Linked Inventory Items */}
                          <div>
                            <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey mb-1.5">
                              Items ({linkedItems.length})
                            </div>
                            {linkedItems.length === 0 ? (
                              <p className="text-[11px] text-cafe-grey">No linked items.</p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {linkedItems.map((item) => (
                                  <span
                                    key={item.id}
                                    className="px-2.5 py-1 rounded-lg bg-cafe-surface border border-cafe-border text-[11px] font-semibold text-cafe-black tabular-nums"
                                  >
                                    {item.name} ({item.currentStock.toLocaleString()} {item.unit})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Purchase History */}
                          <div>
                            <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey mb-1.5">
                              Purchases ({purchases.length})
                            </div>
                            {purchases.length === 0 ? (
                              <p className="text-[11px] text-cafe-grey">No purchases.</p>
                            ) : (
                              <div className="rounded-xl border border-cafe-border bg-cafe-surface overflow-hidden">
                                <table className="w-full text-left border-collapse text-[11px]">
                                  <thead>
                                    <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey uppercase tracking-wider text-[10px]">
                                      <th className="py-2 px-3">Date</th>
                                      <th className="py-2 px-3">Item</th>
                                      <th className="py-2 px-3">Qty</th>
                                      <th className="py-2 px-3">Unit</th>
                                      <th className="py-2 px-3">Total</th>
                                      <th className="py-2 px-3">Note</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-cafe-border/80">
                                    {purchases.map((p) => (
                                      <tr key={p.id}>
                                        <td className="py-2 px-3 text-cafe-grey tabular-nums">{formatDate(p.createdAt)}</td>
                                        <td className="py-2 px-3 font-bold text-cafe-black">{p.ingredientName}</td>
                                        <td className="py-2 px-3 font-mono tabular-nums font-bold text-green-700">
                                          +{p.quantityDelta.toLocaleString()} {p.unit}
                                        </td>
                                        <td className="py-2 px-3 font-mono tabular-nums">
                                          {p.unitCost !== null ? `Rs. ${p.unitCost.toLocaleString()}` : '—'}
                                        </td>
                                        <td className="py-2 px-3 font-mono tabular-nums font-bold">
                                          {p.totalCost !== null ? `Rs. ${p.totalCost.toLocaleString()}` : '—'}
                                        </td>
                                        <td className="py-2 px-3 text-cafe-grey">
                                          {p.reason || 'Restock'} · {p.userName}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <SuppliersModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onChanged={loadVendors}
      />
    </div>
  );
};

