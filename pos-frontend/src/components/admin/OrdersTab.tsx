import React, { useState, useEffect, useCallback } from 'react';
import { Search, RefreshCw, Printer, ChevronDown, ChevronRight, User } from 'lucide-react';
import { api } from '../../services/api';
import { ThermalSlipModal } from '../ThermalSlipModal';

interface OrderItemRecord {
  id: string;
  quantity: number;
  unitPrice: string | number;
  subtotal: string | number;
  notes?: string | null;
  productVariant: {
    name: string;
    product: { name: string };
  };
  modifiers?: Array<{
    modifier: { name: string };
  }>;
}

interface OrderRecord {
  id: string;
  invoiceNumber: string;
  dailyTokenNumber: number;
  orderType: string;
  tableNumber?: string | null;
  status: string;
  paymentMethod?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  subtotal: string | number;
  discountAmount: string | number;
  grandTotal: string | number;
  amountPaidCash?: string | number | null;
  amountPaidCard?: string | number | null;
  amountPaidDigital?: string | number | null;
  cashTendered?: string | number | null;
  changeDue?: string | number | null;
  createdAt: string;
  cashier?: { name: string } | null;
  createdByUser?: { name: string } | null;
  items: OrderItemRecord[];
}

export const OrdersTab: React.FC = () => {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'today' | 'all'>('today');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [slipOrder, setSlipOrder] = useState<OrderRecord | null>(null);

  const fetchOrders = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getOrders({
        page: targetPage,
        limit: 25,
        search: search.trim() || undefined,
        status: statusFilter,
        date: dateFilter,
      });
      setOrders(res.orders || []);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotalCount(res.pagination?.total || 0);
    } catch (err: any) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, dateFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders(page);
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchOrders, page]);

  const handleFilterChange = (newStatus: string) => {
    setStatusFilter(newStatus);
    setPage(1);
  };

  const handleDateChange = (newDate: 'today' | 'all') => {
    setDateFilter(newDate);
    setPage(1);
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const mapOrderToReceiptData = (order: OrderRecord) => ({
    invoiceNumber: order.invoiceNumber,
    dailyTokenNumber: order.dailyTokenNumber,
    orderType: order.orderType,
    tableNumber: order.tableNumber || undefined,
    customerName: order.customerName || undefined,
    cashierName: order.cashier?.name || order.createdByUser?.name || 'Cashier',
    createdAt: order.createdAt,
    items: order.items.map((i) => ({
      name: i.productVariant.product.name,
      variantName: i.productVariant.name,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      subtotal: Number(i.subtotal),
      modifiers: i.modifiers?.map((m) => m.modifier.name) || [],
      notes: i.notes || undefined,
    })),
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    grandTotal: Number(order.grandTotal),
    paymentMethod: order.paymentMethod || undefined,
    amountPaidCash: order.amountPaidCash ? Number(order.amountPaidCash) : undefined,
    amountPaidCard: order.amountPaidCard ? Number(order.amountPaidCard) : undefined,
    amountPaidDigital: order.amountPaidDigital ? Number(order.amountPaidDigital) : undefined,
    cashTendered: order.cashTendered ? Number(order.cashTendered) : undefined,
    changeDue: order.changeDue ? Number(order.changeDue) : undefined,
  });

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'PUNCHED':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'CANCELLED':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-zinc-100 text-zinc-700 border-zinc-200';
    }
  };

  return (
    <div className="space-y-4">
      {/* Focused Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          {/* Search */}
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Bill #, Token #, Customer..."
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          {/* Date Scope */}
          <div className="flex items-center rounded-lg border border-cafe-border bg-cafe-surface p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => handleDateChange('today')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                dateFilter === 'today' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleDateChange('all')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                dateFilter === 'all' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              All Time
            </button>
          </div>

          {/* Status Filter */}
          <div className="flex items-center rounded-lg border border-cafe-border bg-cafe-surface p-0.5 text-xs font-bold">
            {['ALL', 'PAID', 'PUNCHED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => handleFilterChange(st)}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  statusFilter === st ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                }`}
              >
                {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-cafe-grey px-2 py-1 rounded bg-cafe-surface border border-cafe-border">
            {totalCount} {totalCount === 1 ? 'Order' : 'Orders'}
          </span>
          <button
            type="button"
            onClick={() => fetchOrders(page)}
            disabled={loading}
            className="h-9 px-3 rounded-lg border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Orders Table */}
      <div className="rounded-xl border border-cafe-border bg-cafe-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/60 text-cafe-grey font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 w-8"></th>
                <th className="py-3 px-3">Bill & Token</th>
                <th className="py-3 px-3">Date & Time</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Items</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-cafe-grey font-medium">
                    {loading ? 'Loading orders...' : 'No orders found.'}
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const isExpanded = expandedOrderId === order.id;
                  const firstItem = order.items[0];
                  const extraCount = order.items.length - 1;

                  return (
                    <React.Fragment key={order.id}>
                      <tr
                        onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                        className="hover:bg-cafe-hover/60 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 text-cafe-grey">
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-cafe-black">{order.invoiceNumber}</span>
                            <span className="px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 font-mono text-[10px] font-bold text-zinc-700">
                              #{order.dailyTokenNumber}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-cafe-grey whitespace-nowrap">
                          {formatTime(order.createdAt)}
                        </td>
                        <td className="py-3 px-3">
                          {order.customerName ? (
                            <div className="flex items-center gap-1.5">
                              <User size={12} className="text-cafe-grey shrink-0" />
                              <div>
                                <div className="font-bold text-cafe-black leading-tight">{order.customerName}</div>
                                {order.customerPhone && (
                                  <div className="text-[10px] text-cafe-grey font-mono">{order.customerPhone}</div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-cafe-grey">Walk-in</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {firstItem ? (
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-cafe-black truncate max-w-[200px]">
                                {firstItem.quantity}x {firstItem.productVariant.product.name}
                              </span>
                              {extraCount > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 shrink-0">
                                  +{extraCount} more
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-cafe-grey">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="font-extrabold text-cafe-black">
                            Rs. {Number(order.grandTotal).toLocaleString()}
                          </div>
                          {order.paymentMethod && (
                            <div className="text-[10px] font-bold text-cafe-grey">{order.paymentMethod}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[10px] font-extrabold uppercase ${getStatusStyle(
                              order.status
                            )}`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSlipOrder(order);
                            }}
                            title="View & Re-print Receipt"
                            className="h-7 px-2.5 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-black hover:text-cafe-bg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Printer size={12} />
                            <span>Receipt</span>
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Order Details Row */}
                      {isExpanded && (
                        <tr className="bg-cafe-bg/70">
                          <td colSpan={8} className="px-6 py-3 border-t border-dashed border-cafe-border">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                              <div className="space-y-1.5 flex-1">
                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-cafe-grey">
                                  Order Items
                                </div>
                                <div className="divide-y divide-cafe-border/60 border border-cafe-border rounded-lg bg-cafe-surface">
                                  {order.items.map((item) => (
                                    <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-4">
                                      <div>
                                        <span className="font-bold text-cafe-black">
                                          {item.quantity}x {item.productVariant.product.name}
                                        </span>{' '}
                                        <span className="text-cafe-grey">({item.productVariant.name})</span>
                                        {item.modifiers && item.modifiers.length > 0 && (
                                          <div className="text-[11px] text-cafe-grey pl-4">
                                            + {item.modifiers.map((m) => m.modifier.name).join(', ')}
                                          </div>
                                        )}
                                      </div>
                                      <div className="font-mono font-bold text-cafe-black">
                                        Rs. {Number(item.subtotal).toLocaleString()}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="sm:w-56 space-y-1.5 text-[11px] bg-cafe-surface p-3 rounded-lg border border-cafe-border shrink-0">
                                <div className="flex justify-between">
                                  <span className="text-cafe-grey">Order Type:</span>
                                  <span className="font-bold">
                                    {order.orderType.replace('_', ' ')}
                                    {order.tableNumber ? ` (${order.tableNumber})` : ''}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-cafe-grey">Cashier:</span>
                                  <span className="font-bold">{order.cashier?.name || order.createdByUser?.name || '-'}</span>
                                </div>
                                <div className="flex justify-between border-t border-cafe-border pt-1.5 mt-1.5">
                                  <span className="text-cafe-grey">Grand Total:</span>
                                  <span className="font-extrabold">Rs. {Number(order.grandTotal).toLocaleString()}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-cafe-border bg-cafe-bg/40 flex items-center justify-between text-xs">
            <span className="text-cafe-grey font-medium">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-3 rounded border border-cafe-border bg-cafe-surface disabled:opacity-40 font-bold cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 px-3 rounded border border-cafe-border bg-cafe-surface disabled:opacity-40 font-bold cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Exact Historical Receipt Preview & Reprint Modal */}
      {slipOrder && (
        <ThermalSlipModal
          isOpen={Boolean(slipOrder)}
          orderId={slipOrder.id}
          type="RECEIPT"
          receiptData={mapOrderToReceiptData(slipOrder)}
          onClose={() => setSlipOrder(null)}
        />
      )}
    </div>
  );
};

