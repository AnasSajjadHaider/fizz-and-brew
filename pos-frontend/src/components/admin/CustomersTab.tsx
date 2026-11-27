import React, { useEffect, useState } from 'react';
import { Search, Users, ChevronDown, ChevronRight } from 'lucide-react';
import { adminApi, CustomerLoyaltyItem } from '../../services/adminApi';

export const CustomersTab: React.FC = () => {
  const [customers, setCustomers] = useState<CustomerLoyaltyItem[]>([]);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [targetOrders, setTargetOrders] = useState(5);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCustomers = async (q?: string) => {
    try {
      setLoading(true);
      const res = await adminApi.getCustomers(q);
      setCustomers(res.customers);
      setTotalCustomers(res.totalCustomers);
      setTargetOrders(res.targetOrders);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Load failed');
    } finally {
      setLoading(false);
    }
  };

  const didMountSearchRef = React.useRef(false);

  useEffect(() => {
    loadCustomers();
  }, []);

  useEffect(() => {
    if (!didMountSearchRef.current) {
      didMountSearchRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      adminApi
        .getCustomers(search)
        .then((res) => {
          setCustomers(res.customers);
          setTotalCustomers(res.totalCustomers);
          setTargetOrders(res.targetOrders);
        })
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2">
          <Users size={17} className="text-cafe-black" />
          <h2 className="text-lg font-black tracking-tight text-cafe-black">Customers</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-cafe-surface border border-cafe-border text-xs font-bold tabular-nums text-cafe-grey">
            {totalCustomers}
          </span>
        </div>

        <div className="relative w-full sm:w-60">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:outline-hidden focus:border-cafe-black"
          />
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Customers Table (Mobile & Desktop) */}
      <div className="rounded-2xl border border-cafe-border bg-cafe-surface overflow-x-auto shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-xs text-cafe-grey">Loading...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-xs text-cafe-grey">No customers.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey uppercase tracking-widest text-[10px] whitespace-nowrap">
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-3 w-8 border-r border-cafe-border/60"></th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold border-r border-cafe-border/60">Phone</th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold border-r border-cafe-border/60">Name</th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold border-r border-cafe-border/60">Loyalty</th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold border-r border-cafe-border/60">Orders</th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold border-r border-cafe-border/60">Spent</th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold border-r border-cafe-border/60">Rewards</th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold border-r border-cafe-border/60">Last</th>
                <th className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-bold">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {customers.map((cust) => {
                const isExpanded = expandedId === cust.id;
                const invoices = cust.invoiceNumbers || [];
                return (
                  <React.Fragment key={cust.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : cust.id)}
                      className="hover:bg-cafe-bg/45 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-3 text-cafe-grey border-r border-cafe-border/60">
                        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-mono tabular-nums font-bold text-cafe-black border-r border-cafe-border/60">
                        {cust.phone || '—'}
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-semibold text-cafe-black border-r border-cafe-border/60">
                        {cust.name || '—'}
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 border-r border-cafe-border/60">
                        <span className="px-2 py-0.5 rounded-md bg-cafe-bg border border-cafe-border font-mono tabular-nums font-bold text-cafe-black">
                          {cust.loyaltyPoints} / {targetOrders}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-mono tabular-nums font-bold text-cafe-black border-r border-cafe-border/60">
                        {cust.totalVisits}
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-mono tabular-nums font-bold text-cafe-black border-r border-cafe-border/60">
                        Rs. {(cust.totalSpent ?? 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 font-mono tabular-nums font-semibold text-cafe-grey border-r border-cafe-border/60">
                        {cust.rewardsRedeemed}x
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 text-cafe-grey tabular-nums border-r border-cafe-border/60">
                        {formatDate(cust.lastOrderAt)}
                      </td>
                      <td className="py-2.5 px-2.5 sm:py-3 sm:px-4 text-cafe-grey tabular-nums">
                        {formatDate(cust.createdAt)}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-cafe-bg/45">
                        <td colSpan={9} className="px-4 sm:px-5 py-3 border-t border-dashed border-cafe-border">
                          <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey mb-1.5">
                            Bills ({invoices.length})
                          </div>
                          {invoices.length === 0 ? (
                            <p className="text-[11px] text-cafe-grey">No bills recorded.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {invoices.map((inv) => (
                                <span
                                  key={inv}
                                  className="px-2 py-0.5 rounded-md bg-cafe-surface border border-cafe-border font-mono text-[11px] font-bold text-cafe-black"
                                >
                                  {inv}
                                </span>
                              ))}
                            </div>
                          )}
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
    </div>
  );
};

