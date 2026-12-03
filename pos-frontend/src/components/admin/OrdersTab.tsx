import React, { useState, useEffect, useCallback } from 'react';
import { Search, RefreshCw, Eye, Trash2, ChevronDown, ChevronRight, User, ArrowUp, ArrowDown, ArrowUpDown, X } from 'lucide-react';
import { api } from '../../services/api';
import { ThermalSlipModal } from '../ThermalSlipModal';

interface OrderItemRecord {
  id: string;
  quantity: number;
  unitPrice: string | number;
  subtotal: string | number;
  notes?: string | null;
  isEdited?: boolean;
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
  taxRate?: string | number | null;
  taxAmount?: string | number | null;
  grandTotal: string | number;
  amountPaidCash?: string | number | null;
  amountPaidCard?: string | number | null;
  amountPaidDigital?: string | number | null;
  cashTendered?: string | number | null;
  changeDue?: string | number | null;
  kotPrintedAt?: string | null;
  isEdited?: boolean;
  paidAt?: string | null;
  createdAt: string;
  customer?: { loyaltyPoints: number } | null;
  loyaltyTarget?: number | null;
  cashier?: { name: string } | null;
  createdByUser?: { name: string } | null;
  auditLogs?: Array<{
    id: string;
    action: string;
    reason?: string | null;
    timestamp: string;
    performedBy?: { name: string } | null;
    adminAuthorizedBy?: { name: string } | null;
  }>;
  items: OrderItemRecord[];
}

export const OrdersTab: React.FC = () => {
  // SWR: Initialize instantly from sessionStorage cache so opening Orders tab is 0ms
  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_orders');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'today' | 'all'>('today');
  const [orderTypeFilter, setOrderTypeFilter] = useState<string>('ALL');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [slipOrder, setSlipOrder] = useState<OrderRecord | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<OrderRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelPassword, setCancelPassword] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Debounce only text search; mount, filters, sort, and page changes fire immediately
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, search.trim() ? 180 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelOrderTarget || !cancelReason.trim() || !cancelPassword) return;
    try {
      setCancelling(true);
      setCancelError('');
      await api.cancelOrder(cancelOrderTarget.id, {
        reason: cancelReason.trim(),
        adminPassword: cancelPassword,
      });
      setCancelOrderTarget(null);
      setCancelReason('');
      setCancelPassword('');
      await fetchOrders(page);
    } catch (err: any) {
      setCancelError(err.message || 'Cancel failed');
    } finally {
      setCancelling(false);
    }
  };

  const fetchOrders = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getOrders({
        page: targetPage,
        limit: 25,
        search: debouncedSearch || undefined,
        status: statusFilter,
        date: dateFilter,
        orderType: orderTypeFilter,
        paymentMethod: paymentMethodFilter,
        sortBy,
        sortOrder,
      });
      const nextOrders = res.orders || [];
      setOrders(nextOrders);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotalCount(res.pagination?.total || 0);
      if (
        targetPage === 1 &&
        !debouncedSearch &&
        statusFilter === 'ALL' &&
        dateFilter === 'today' &&
        orderTypeFilter === 'ALL' &&
        paymentMethodFilter === 'ALL' &&
        sortBy === 'createdAt' &&
        sortOrder === 'desc'
      ) {
        sessionStorage.setItem('fb_cache_orders', JSON.stringify(nextOrders));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, dateFilter, orderTypeFilter, paymentMethodFilter, sortBy, sortOrder]);

  useEffect(() => {
    fetchOrders(page);
  }, [fetchOrders, page]);

  const handleFilterChange = (newStatus: string) => {
    setStatusFilter(newStatus);
    setPage(1);
  };

  const handleDateChange = (newDate: 'today' | 'all') => {
    setDateFilter(newDate);
    setPage(1);
  };

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const renderSortArrow = (column: string) => {
    if (sortBy !== column) {
      return <ArrowUpDown size={11} className="inline ml-1 opacity-40" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp size={11} className="inline ml-1 text-cafe-black" />
    ) : (
      <ArrowDown size={11} className="inline ml-1 text-cafe-black" />
    );
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-PK', {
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
    taxRate: order.taxRate ? Number(order.taxRate) : undefined,
    taxAmount: order.taxAmount ? Number(order.taxAmount) : undefined,
    grandTotal: Number(order.grandTotal),
    paymentMethod: order.paymentMethod || undefined,
    amountPaidCash: order.amountPaidCash ? Number(order.amountPaidCash) : undefined,
    amountPaidCard: order.amountPaidCard ? Number(order.amountPaidCard) : undefined,
    amountPaidDigital: order.amountPaidDigital ? Number(order.amountPaidDigital) : undefined,
    cashTendered: order.cashTendered ? Number(order.cashTendered) : undefined,
    changeDue: order.changeDue ? Number(order.changeDue) : undefined,
    loyaltyPoints: order.customer ? order.customer.loyaltyPoints : undefined,
    loyaltyTarget: order.loyaltyTarget || undefined,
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 flex-1 min-w-0">
          {/* Search */}
          <div className="relative w-full sm:flex-1 sm:max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search bill, token, customer..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date Scope */}
            <div className="flex items-center rounded-xl border border-cafe-border bg-cafe-surface p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleDateChange('today')}
                className={`px-2.5 py-1.5 sm:py-1 rounded-lg transition-colors cursor-pointer ${dateFilter === 'today' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                  }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handleDateChange('all')}
                className={`px-2.5 py-1.5 sm:py-1 rounded-lg transition-colors cursor-pointer ${dateFilter === 'all' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                  }`}
              >
                All
              </button>
            </div>

            {/* Status Filter */}
            <div className="flex items-center rounded-xl border border-cafe-border bg-cafe-surface p-0.5 text-xs font-bold flex-1 sm:flex-initial justify-between sm:justify-start">
              {['ALL', 'PAID', 'PUNCHED', 'CANCELLED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleFilterChange(st)}
                  className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg transition-colors cursor-pointer ${statusFilter === st ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey hover:text-cafe-black'
                    }`}
                >
                  {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            {/* Order Type Filter */}
            <select
              value={orderTypeFilter}
              onChange={(e) => {
                setOrderTypeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold text-cafe-black focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">Type: All</option>
              <option value="DINE_IN">Dine-In</option>
              <option value="TAKEAWAY">Takeaway</option>
              <option value="ONLINE">Online</option>
            </select>

            {/* Payment Method Filter */}
            <select
              value={paymentMethodFilter}
              onChange={(e) => {
                setPaymentMethodFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold text-cafe-black focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">Pay: All</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="DIGITAL">Digital</option>
              <option value="SPLIT">Split</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <span className="text-[11px] font-bold tabular-nums text-cafe-grey px-2.5 py-1.5 rounded-xl bg-cafe-surface border border-cafe-border">
            {totalCount} {totalCount === 1 ? 'Order' : 'Orders'}
          </span>
          <button
            type="button"
            onClick={() => fetchOrders(page)}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Orders: Mobile Vertical Cards (< md) + Desktop Table (md+) */}
      <div className="md:hidden space-y-2.5">
        {orders.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey font-medium">
            {loading ? 'Loading...' : 'No orders.'}
          </div>
        ) : (
          orders.map((order) => {
            const isExpanded = expandedOrderId === order.id;
            const firstItem = order.items[0];
            const extraCount = order.items.length - 1;

            return (
              <div
                key={order.id}
                onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                className="rounded-2xl border border-cafe-border bg-cafe-surface p-3.5 shadow-xs space-y-2.5 cursor-pointer transition-colors hover:bg-cafe-bg/30"
              >
                {/* Card Top: Bill + Token + Status + Chevron */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-cafe-grey shrink-0">
                      {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </span>
                    <span className="font-mono tabular-nums font-extrabold text-xs text-cafe-black truncate">
                      {order.invoiceNumber}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-cafe-bg border border-cafe-border/80 font-mono tabular-nums text-[10px] font-bold text-cafe-mocha shrink-0">
                      #{order.dailyTokenNumber}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {order.isEdited && (
                      <span className="inline-block px-2 py-0.5 rounded-md border border-orange-300 bg-orange-100 text-orange-800 text-[10px] font-extrabold uppercase">
                        EDITED
                      </span>
                    )}
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase shrink-0 ${getStatusStyle(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Card Middle: Date/Time + Customer */}
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    {order.customerName ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <User size={12} className="text-cafe-grey shrink-0" />
                        <span className="font-bold text-cafe-black truncate">{order.customerName}</span>
                        {order.customerPhone && (
                          <span className="text-[10px] text-cafe-grey font-mono tabular-nums shrink-0">
                            {order.customerPhone}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-cafe-grey">Walk-in</span>
                    )}
                  </div>
                  <div className="text-cafe-grey font-mono tabular-nums shrink-0">
                    {formatDate(order.createdAt)} · {formatTime(order.createdAt)}
                  </div>
                </div>

                {/* Card Summary: Items + Total */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-cafe-border/60 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {firstItem ? (
                      <>
                        <span className="font-semibold text-cafe-black truncate">
                          {firstItem.quantity}x {firstItem.productVariant.product.name}
                        </span>
                        {extraCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-cafe-bg border border-cafe-border/60 text-cafe-grey shrink-0 tabular-nums">
                            +{extraCount}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-cafe-grey">-</span>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums font-extrabold text-cafe-black">
                      Rs. {Number(order.grandTotal).toLocaleString()}
                    </div>
                    {order.paymentMethod && (
                      <div className="text-[10px] font-bold text-cafe-grey">{order.paymentMethod}</div>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex items-center justify-end gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setSlipOrder(order)}
                    title="Receipt"
                    aria-label="View & Re-print Receipt"
                    className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Eye size={14} />
                  </button>
                  {order.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelOrderTarget(order);
                        setCancelReason('');
                        setCancelPassword('');
                        setCancelError('');
                      }}
                      title="Cancel"
                      aria-label="Cancel Order"
                      className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-red-600 hover:text-white hover:border-red-600 inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                {/* Expanded Mobile Order Details */}
                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="pt-3 border-t border-dashed border-cafe-border space-y-3 text-xs"
                  >
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
                        Items
                      </div>
                      <div className="divide-y divide-cafe-border/60 border border-cafe-border rounded-xl bg-cafe-bg/35 overflow-hidden">
                        {order.items.map((item) => (
                          <div key={item.id} className="px-3 py-2 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <span className="font-bold text-cafe-black">
                                {item.quantity}x {item.productVariant.product.name}
                              </span>{' '}
                              <span className="text-cafe-grey">({item.productVariant.name})</span>
                              {item.isEdited && (
                                <span className="ml-1.5 inline-block px-1.5 py-0.2 rounded border border-orange-300 bg-orange-100 text-orange-800 text-[9px] font-extrabold uppercase">
                                  EDITED
                                </span>
                              )}
                              {item.modifiers && item.modifiers.length > 0 && (
                                <div className="text-[11px] text-cafe-grey pl-3">
                                  + {item.modifiers.map((m) => m.modifier.name).join(', ')}
                                </div>
                              )}
                              {item.notes && (
                                <div className="text-[11px] italic text-cafe-mocha pl-3">
                                  Note: {item.notes}
                                </div>
                              )}
                            </div>
                            <div className="font-mono tabular-nums font-bold text-cafe-black shrink-0">
                              Rs. {Number(item.subtotal).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {order.auditLogs && order.auditLogs.length > 0 && (
                      <div className="p-2.5 rounded-xl border border-red-200 bg-red-50/70 space-y-1 text-[11px]">
                        <div className="text-[10px] font-extrabold uppercase tracking-widest text-red-800">
                          Audit Log
                        </div>
                        {order.auditLogs.map((log) => (
                          <div key={log.id} className="text-red-900 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              <strong className="font-bold">{log.action.replace('_', ' ')}</strong>
                              {log.reason ? `: ${log.reason}` : ''}
                              {log.performedBy?.name ? ` · By ${log.performedBy.name}` : ''}
                              {log.adminAuthorizedBy?.name ? ` · Approved by ${log.adminAuthorizedBy.name}` : ''}
                            </span>
                            <span className="font-mono text-[10px] text-red-700 tabular-nums">
                              {formatTime(log.timestamp)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-1.5 text-[11px] bg-cafe-bg/40 p-3 rounded-xl border border-cafe-border">
                      <div className="flex justify-between">
                        <span className="text-cafe-grey">Type</span>
                        <span className="font-bold text-cafe-black">
                          {order.orderType.replace('_', ' ')}
                          {order.tableNumber ? ` (${order.tableNumber})` : ''}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-cafe-grey">Cashier</span>
                        <span className="font-bold text-cafe-black">{order.cashier?.name || order.createdByUser?.name || '-'}</span>
                      </div>
                      {order.kotPrintedAt && (
                        <div className="flex justify-between">
                          <span className="text-cafe-grey">KOT</span>
                          <span className="font-mono tabular-nums text-cafe-black">{formatTime(order.kotPrintedAt)}</span>
                        </div>
                      )}
                      {order.paidAt && (
                        <div className="flex justify-between">
                          <span className="text-cafe-grey">Paid</span>
                          <span className="font-mono tabular-nums text-cafe-black">{formatTime(order.paidAt)}</span>
                        </div>
                      )}
                      <div className="border-t border-cafe-border/70 pt-1.5 mt-1.5 space-y-1">
                        <div className="flex justify-between">
                          <span className="text-cafe-grey">Subtotal</span>
                          <span className="font-mono tabular-nums font-semibold text-cafe-black">
                            Rs. {Number(order.subtotal).toLocaleString()}
                          </span>
                        </div>
                        {Number(order.discountAmount || 0) > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Discount</span>
                            <span className="font-mono tabular-nums font-semibold">
                              -Rs. {Number(order.discountAmount).toLocaleString()}
                            </span>
                          </div>
                        )}
                        {Number(order.taxAmount || 0) > 0 && (
                          <div className="flex justify-between">
                            <span className="text-cafe-grey">
                              Tax{Number(order.taxRate || 0) > 0 ? ` (${Number(order.taxRate)}%)` : ''}
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-cafe-black">
                              Rs. {Number(order.taxAmount).toLocaleString()}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex justify-between border-t border-cafe-border pt-1.5 mt-1.5">
                        <span className="text-cafe-grey font-bold">Total</span>
                        <span className="font-mono tabular-nums font-extrabold text-cafe-black">Rs. {Number(order.grandTotal).toLocaleString()}</span>
                      </div>
                      {(Number(order.amountPaidCash || 0) > 0 ||
                        Number(order.amountPaidCard || 0) > 0 ||
                        Number(order.amountPaidDigital || 0) > 0) && (
                          <div className="border-t border-cafe-border/70 pt-1.5 mt-1.5 space-y-0.5 text-[10px] text-cafe-grey">
                            {Number(order.amountPaidCash || 0) > 0 && (
                              <div className="flex justify-between">
                                <span>Cash</span>
                                <span className="font-mono tabular-nums">Rs. {Number(order.amountPaidCash).toLocaleString()}</span>
                              </div>
                            )}
                            {Number(order.amountPaidCard || 0) > 0 && (
                              <div className="flex justify-between">
                                <span>Card</span>
                                <span className="font-mono tabular-nums">Rs. {Number(order.amountPaidCard).toLocaleString()}</span>
                              </div>
                            )}
                            {Number(order.amountPaidDigital || 0) > 0 && (
                              <div className="flex justify-between">
                                <span>Digital</span>
                                <span className="font-mono tabular-nums">Rs. {Number(order.amountPaidDigital).toLocaleString()}</span>
                              </div>
                            )}
                            {Number(order.changeDue || 0) > 0 && (
                              <div className="flex justify-between text-cafe-black font-semibold">
                                <span>Change</span>
                                <span className="font-mono tabular-nums">Rs. {Number(order.changeDue).toLocaleString()}</span>
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {totalPages > 1 && (
          <div className="px-4 py-2.5 rounded-2xl border border-cafe-border bg-cafe-surface flex items-center justify-between text-xs shadow-xs">
            <span className="text-cafe-grey font-medium tabular-nums">
              {page} / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-3 rounded-lg border border-cafe-border bg-cafe-bg/50 hover:bg-cafe-hover disabled:opacity-40 font-bold cursor-pointer transition-colors"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-3 rounded-lg border border-cafe-border bg-cafe-bg/50 hover:bg-cafe-hover disabled:opacity-40 font-bold cursor-pointer transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Orders Table (Desktop md+) */}
      <div className="hidden md:block rounded-2xl border border-cafe-border bg-cafe-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey font-bold uppercase tracking-widest text-[10px]">
                <th className="py-3 px-4 w-8"></th>
                <th
                  onClick={() => handleSort('invoiceNumber')}
                  className="py-3 px-3 cursor-pointer select-none hover:text-cafe-black"
                >
                  Bill{renderSortArrow('invoiceNumber')}
                </th>
                <th
                  onClick={() => handleSort('createdAt')}
                  className="py-3 px-3 cursor-pointer select-none hover:text-cafe-black"
                >
                  Date{renderSortArrow('createdAt')}
                </th>
                <th className="py-3 px-3">Time</th>
                <th
                  onClick={() => handleSort('customerName')}
                  className="py-3 px-3 cursor-pointer select-none hover:text-cafe-black"
                >
                  Customer{renderSortArrow('customerName')}
                </th>
                <th className="py-3 px-3">Items</th>
                <th
                  onClick={() => handleSort('grandTotal')}
                  className="py-3 px-3 text-right cursor-pointer select-none hover:text-cafe-black"
                >
                  Total{renderSortArrow('grandTotal')}
                </th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3 px-3 text-center cursor-pointer select-none hover:text-cafe-black"
                >
                  Status{renderSortArrow('status')}
                </th>
                <th className="py-3 px-4 text-right">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-cafe-grey font-medium">
                    {loading ? 'Loading...' : 'No orders.'}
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
                        className="hover:bg-cafe-bg/50 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 text-cafe-grey">
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono tabular-nums font-extrabold text-cafe-black">{order.invoiceNumber}</span>
                            <span className="px-1.5 py-0.5 rounded-md bg-cafe-bg border border-cafe-border/80 font-mono tabular-nums text-[10px] font-bold text-cafe-mocha">
                              #{order.dailyTokenNumber}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-cafe-grey font-mono tabular-nums whitespace-nowrap">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="py-3 px-3 text-cafe-grey tabular-nums whitespace-nowrap">
                          {formatTime(order.createdAt)}
                        </td>
                        <td className="py-3 px-3">
                          {order.customerName ? (
                            <div className="flex items-center gap-1.5">
                              <User size={12} className="text-cafe-grey shrink-0" />
                              <div>
                                <div className="font-bold text-cafe-black leading-tight">{order.customerName}</div>
                                {order.customerPhone && (
                                  <div className="text-[10px] text-cafe-grey font-mono tabular-nums">{order.customerPhone}</div>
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
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-cafe-bg border border-cafe-border/60 text-cafe-grey shrink-0 tabular-nums">
                                  +{extraCount}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-cafe-grey">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="font-mono tabular-nums font-extrabold text-cafe-black">
                            Rs. {Number(order.grandTotal).toLocaleString()}
                          </div>
                          {order.paymentMethod && (
                            <div className="text-[10px] font-bold text-cafe-grey">{order.paymentMethod}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-1 flex-wrap justify-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase ${getStatusStyle(
                                order.status
                              )}`}
                            >
                              {order.status}
                            </span>
                            {order.isEdited && (
                              <span className="inline-block px-2 py-0.5 rounded-md border border-orange-300 bg-orange-100 text-orange-800 text-[10px] font-extrabold uppercase">
                                EDITED
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSlipOrder(order);
                              }}
                              title="Receipt"
                              aria-label="View & Re-print Receipt"
                              className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Eye size={13} />
                            </button>
                            {order.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCancelOrderTarget(order);
                                  setCancelReason('');
                                  setCancelPassword('');
                                  setCancelError('');
                                }}
                                title="Cancel"
                                aria-label="Cancel Order"
                                className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-red-600 hover:text-white hover:border-red-600 inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Order Details Row */}
                      {isExpanded && (
                        <tr className="bg-cafe-bg/50">
                          <td colSpan={9} className="px-5 py-3.5 border-t border-dashed border-cafe-border">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                              <div className="space-y-1.5 flex-1">
                                <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
                                  Items
                                </div>
                                <div className="divide-y divide-cafe-border/60 border border-cafe-border rounded-xl bg-cafe-surface overflow-hidden">
                                  {order.items.map((item) => (
                                    <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-4">
                                      <div>
                                        <span className="font-bold text-cafe-black">
                                          {item.quantity}x {item.productVariant.product.name}
                                        </span>{' '}
                                        <span className="text-cafe-grey">({item.productVariant.name})</span>
                                        {item.isEdited && (
                                          <span className="ml-1.5 inline-block px-1.5 py-0.2 rounded border border-orange-300 bg-orange-100 text-orange-800 text-[9px] font-extrabold uppercase">
                                            EDITED
                                          </span>
                                        )}
                                        {item.modifiers && item.modifiers.length > 0 && (
                                          <div className="text-[11px] text-cafe-grey pl-4">
                                            + {item.modifiers.map((m) => m.modifier.name).join(', ')}
                                          </div>
                                        )}
                                        {item.notes && (
                                          <div className="text-[11px] italic text-cafe-mocha pl-4">
                                            Note: {item.notes}
                                          </div>
                                        )}
                                      </div>
                                      <div className="font-mono tabular-nums font-bold text-cafe-black">
                                        Rs. {Number(item.subtotal).toLocaleString()}
                                      </div>
                                    </div>
                                  ))}
                                </div>

                                {order.auditLogs && order.auditLogs.length > 0 && (
                                  <div className="mt-2.5 p-2.5 rounded-xl border border-red-200 bg-red-50/70 space-y-1 text-[11px]">
                                    <div className="text-[10px] font-extrabold uppercase tracking-widest text-red-800">
                                      Audit Log
                                    </div>
                                    {order.auditLogs.map((log) => (
                                      <div key={log.id} className="text-red-900 flex flex-wrap items-center justify-between gap-2">
                                        <span>
                                          <strong className="font-bold">{log.action.replace('_', ' ')}</strong>
                                          {log.reason ? `: ${log.reason}` : ''}
                                          {log.performedBy?.name ? ` · By ${log.performedBy.name}` : ''}
                                          {log.adminAuthorizedBy?.name ? ` · Approved by ${log.adminAuthorizedBy.name}` : ''}
                                        </span>
                                        <span className="font-mono text-[10px] text-red-700 tabular-nums">
                                          {formatTime(log.timestamp)}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="sm:w-60 space-y-1.5 text-[11px] bg-cafe-surface p-3 rounded-xl border border-cafe-border shrink-0">
                                <div className="flex justify-between">
                                  <span className="text-cafe-grey">Type</span>
                                  <span className="font-bold text-cafe-black">
                                    {order.orderType.replace('_', ' ')}
                                    {order.tableNumber ? ` (${order.tableNumber})` : ''}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-cafe-grey">Cashier</span>
                                  <span className="font-bold text-cafe-black">{order.cashier?.name || order.createdByUser?.name || '-'}</span>
                                </div>
                                {order.kotPrintedAt && (
                                  <div className="flex justify-between">
                                    <span className="text-cafe-grey">KOT</span>
                                    <span className="font-mono tabular-nums text-cafe-black">{formatTime(order.kotPrintedAt)}</span>
                                  </div>
                                )}
                                {order.paidAt && (
                                  <div className="flex justify-between">
                                    <span className="text-cafe-grey">Paid</span>
                                    <span className="font-mono tabular-nums text-cafe-black">{formatTime(order.paidAt)}</span>
                                  </div>
                                )}
                                <div className="border-t border-cafe-border/70 pt-1.5 mt-1.5 space-y-1">
                                  <div className="flex justify-between">
                                    <span className="text-cafe-grey">Subtotal</span>
                                    <span className="font-mono tabular-nums font-semibold text-cafe-black">
                                      Rs. {Number(order.subtotal).toLocaleString()}
                                    </span>
                                  </div>
                                  {Number(order.discountAmount || 0) > 0 && (
                                    <div className="flex justify-between text-emerald-700">
                                      <span>Discount</span>
                                      <span className="font-mono tabular-nums font-semibold">
                                        -Rs. {Number(order.discountAmount).toLocaleString()}
                                      </span>
                                    </div>
                                  )}
                                  {Number(order.taxAmount || 0) > 0 && (
                                    <div className="flex justify-between">
                                      <span className="text-cafe-grey">
                                        Tax{Number(order.taxRate || 0) > 0 ? ` (${Number(order.taxRate)}%)` : ''}
                                      </span>
                                      <span className="font-mono tabular-nums font-semibold text-cafe-black">
                                        Rs. {Number(order.taxAmount).toLocaleString()}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <div className="flex justify-between border-t border-cafe-border pt-1.5 mt-1.5">
                                  <span className="text-cafe-grey font-bold">Total</span>
                                  <span className="font-mono tabular-nums font-extrabold text-cafe-black">Rs. {Number(order.grandTotal).toLocaleString()}</span>
                                </div>
                                {(Number(order.amountPaidCash || 0) > 0 ||
                                  Number(order.amountPaidCard || 0) > 0 ||
                                  Number(order.amountPaidDigital || 0) > 0) && (
                                    <div className="border-t border-cafe-border/70 pt-1.5 mt-1.5 space-y-0.5 text-[10px] text-cafe-grey">
                                      {Number(order.amountPaidCash || 0) > 0 && (
                                        <div className="flex justify-between">
                                          <span>Cash</span>
                                          <span className="font-mono tabular-nums">Rs. {Number(order.amountPaidCash).toLocaleString()}</span>
                                        </div>
                                      )}
                                      {Number(order.amountPaidCard || 0) > 0 && (
                                        <div className="flex justify-between">
                                          <span>Card</span>
                                          <span className="font-mono tabular-nums">Rs. {Number(order.amountPaidCard).toLocaleString()}</span>
                                        </div>
                                      )}
                                      {Number(order.amountPaidDigital || 0) > 0 && (
                                        <div className="flex justify-between">
                                          <span>Digital</span>
                                          <span className="font-mono tabular-nums">Rs. {Number(order.amountPaidDigital).toLocaleString()}</span>
                                        </div>
                                      )}
                                      {Number(order.changeDue || 0) > 0 && (
                                        <div className="flex justify-between text-cafe-black font-semibold">
                                          <span>Change</span>
                                          <span className="font-mono tabular-nums">Rs. {Number(order.changeDue).toLocaleString()}</span>
                                        </div>
                                      )}
                                    </div>
                                  )}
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
          <div className="px-4 py-2.5 border-t border-cafe-border bg-cafe-bg/35 flex items-center justify-between text-xs">
            <span className="text-cafe-grey font-medium tabular-nums">
              {page} / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-3 rounded-lg border border-cafe-border bg-cafe-surface hover:bg-cafe-hover disabled:opacity-40 font-bold cursor-pointer transition-colors"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 px-3 rounded-lg border border-cafe-border bg-cafe-surface hover:bg-cafe-hover disabled:opacity-40 font-bold cursor-pointer transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Instant Receipt Preview (0ms) + Backend Reprint */}
      {slipOrder && (
        <ThermalSlipModal
          isOpen={Boolean(slipOrder)}
          orderId={slipOrder.id}
          type="RECEIPT"
          receiptData={mapOrderToReceiptData(slipOrder)}
          onClose={() => setSlipOrder(null)}
        />
      )}

      {cancelOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-cafe-border/80">
              <h3 className="text-sm font-black tracking-tight text-cafe-black font-mono">
                Cancel {cancelOrderTarget.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setCancelOrderTarget(null)}
                className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {cancelError && (
              <div className="px-3 py-2 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-700">
                {cancelError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-cafe-grey mb-1">Reason</label>
                <input
                  type="text"
                  required
                  placeholder="Reason..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold focus:outline-hidden focus:border-cafe-black"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-cafe-grey mb-1">Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••"
                  value={cancelPassword}
                  onChange={(e) => setCancelPassword(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold focus:outline-hidden focus:border-cafe-black"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCancelOrderTarget(null)}
                className="h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-xs font-bold cursor-pointer transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="h-9 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-50 cursor-pointer transition-colors"
              >
                {cancelling ? '...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

