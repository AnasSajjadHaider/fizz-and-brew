import React, { useEffect, useState } from 'react';
import {
  X,
  Printer,
  CreditCard,
  RefreshCw,
  Clock,
  CheckCircle2,
  Plus,
  Pencil,
  ReceiptText,
  ClipboardList,
  Globe,
  Truck,
  ShoppingBag,
  Phone,
  MapPin,
  PauseCircle,
  PlayCircle,
  AlertTriangle,
  Ban,
  Check,
} from 'lucide-react';

export type PosOrdersTab = 'PUNCHED' | 'ONLINE' | 'SHIFT';

interface PosOrdersModalProps {
  isOpen: boolean;
  activeTab: PosOrdersTab;
  onChangeTab: (tab: PosOrdersTab) => void;
  punchedOrders: any[];
  onlineOrders: any[];
  shiftOrders: any[];
  isWebsitePaused: boolean;
  websitePauseLoading?: boolean;
  onToggleWebsitePause: () => void;
  loading: boolean;
  error?: string;
  onRefresh: () => void;
  onAcceptOnlineOrder: (order: any) => Promise<void>;
  onRejectOnlineOrder: (order: any, reason: string) => Promise<void>;
  onDispatchOnlineOrder: (order: any) => Promise<void>;
  onPayPunchedOrder: (order: any) => void;
  onToggleReady?: (order: any) => void;
  onAddItemsToOrder?: (order: any) => void;
  onEditOrder?: (order: any) => void;
  onViewSlip: (order: any, slipType: 'KOT' | 'RECEIPT') => void;
  onClose: () => void;
}

function formatDateTime(dateStr: string) {
  try {
    const d = new Date(dateStr);
    const datePart = d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short' });
    const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${datePart}, ${timePart}`;
  } catch {
    return '';
  }
}

const POLITE_REJECT_REASONS = [
  'Item currently out of stock',
  'Kitchen is temporarily at capacity',
  'Outside our delivery area',
  'Unable to reach customer by phone',
];

export const PosOrdersModal: React.FC<PosOrdersModalProps> = ({
  isOpen,
  activeTab,
  onChangeTab,
  punchedOrders,
  onlineOrders,
  shiftOrders,
  isWebsitePaused,
  websitePauseLoading = false,
  onToggleWebsitePause,
  loading,
  error,
  onRefresh,
  onAcceptOnlineOrder,
  onRejectOnlineOrder,
  onDispatchOnlineOrder,
  onPayPunchedOrder,
  onToggleReady,
  onAddItemsToOrder,
  onEditOrder,
  onViewSlip,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setRejectTarget(null);
      setRejectReason('');
      setRejectError('');
      return;
    }
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const pendingOnlineCount = onlineOrders.filter((o) => o.status === 'DRAFT').length;
  const orders =
    activeTab === 'ONLINE'
      ? onlineOrders
      : activeTab === 'PUNCHED'
      ? punchedOrders
      : shiftOrders;

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setRejectError('Please provide a polite reason (at least 3 characters).');
      return;
    }
    setBusyOrderId(rejectTarget.id);
    setRejectError('');
    try {
      await onRejectOnlineOrder(rejectTarget, trimmed);
      setRejectTarget(null);
      setRejectReason('');
    } catch (err: any) {
      setRejectError(err.message || 'Failed to reject order');
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl border border-cafe-border bg-cafe-surface shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-cafe-border/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 rounded-xl border border-cafe-border bg-cafe-bg/80">
            <button
              type="button"
              onClick={() => onChangeTab('PUNCHED')}
              className={`h-8 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'PUNCHED'
                  ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                  : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              <span>Punched</span>
              <span
                className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] ${
                  activeTab === 'PUNCHED' ? 'bg-white/20 text-cafe-bg' : 'bg-cafe-surface text-cafe-black'
                }`}
              >
                {punchedOrders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('ONLINE')}
              className={`h-8 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'ONLINE'
                  ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                  : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              <Globe size={12} />
              <span>Online</span>
              <span
                className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] ${
                  pendingOnlineCount > 0
                    ? 'bg-amber-500 text-white'
                    : activeTab === 'ONLINE'
                    ? 'bg-white/20 text-cafe-bg'
                    : 'bg-cafe-surface text-cafe-black'
                }`}
              >
                {pendingOnlineCount > 0 ? `${pendingOnlineCount} new` : onlineOrders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('SHIFT')}
              className={`h-8 px-3 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'SHIFT'
                  ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                  : 'text-cafe-grey hover:text-cafe-black'
              }`}
            >
              <span>Shift Orders</span>
              <span
                className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] ${
                  activeTab === 'SHIFT' ? 'bg-white/20 text-cafe-bg' : 'bg-cafe-surface text-cafe-black'
                }`}
              >
                {shiftOrders.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Refresh"
              className="w-9 h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-cafe-black flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="w-9 h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-cafe-black flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Online Orders Toolbar (Pause/Resume toggle) */}
        {activeTab === 'ONLINE' && (
          <div className="px-5 py-2.5 border-b border-cafe-border/70 bg-cafe-bg/60 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-cafe-grey font-semibold flex items-center gap-2">
              <span>
                {pendingOnlineCount > 0
                  ? `${pendingOnlineCount} pending acceptance`
                  : 'No new orders awaiting acceptance'}
              </span>
              {onlineOrders.length > 0 && (
                <span>· {onlineOrders.length} active online</span>
              )}
            </div>
            <button
              type="button"
              disabled={websitePauseLoading}
              onClick={onToggleWebsitePause}
              className={`h-8 px-3 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
                isWebsitePaused
                  ? 'border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              {isWebsitePaused ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
              <span>{isWebsitePaused ? 'Online Paused (Resume)' : 'Pause Online Orders'}</span>
            </button>
          </div>
        )}

        {/* Orders List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-cafe-bg/40">
          {error && (
            <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-semibold">
              {error}
            </div>
          )}
          {loading && orders.length === 0 ? (
            <div className="py-14 text-center text-xs font-semibold text-cafe-grey">Loading...</div>
          ) : orders.length === 0 ? (
            <div className="py-14 text-center text-xs font-semibold text-cafe-grey">
              {activeTab === 'ONLINE'
                ? 'No active online orders.'
                : activeTab === 'PUNCHED'
                ? 'No punched orders pending.'
                : 'No orders in current shift yet.'}
            </div>
          ) : (
            orders.map((order) => {
              const isOnline = order.orderType === 'ONLINE';
              const isDraftOnline = isOnline && order.status === 'DRAFT';
              const elapsedMins = Math.floor((nowMs - new Date(order.createdAt).getTime()) / 60000);
              const isOverduePending = isDraftOnline && elapsedMins >= 5;
              const isBusy = busyOrderId === order.id;

              const typeLabel =
                order.orderType === 'DINE_IN'
                  ? order.tableNumber
                    ? `Dine In · ${order.tableNumber}`
                    : 'Dine In'
                  : order.orderType === 'TAKEAWAY'
                  ? 'Takeaway'
                  : order.fulfillmentType === 'DELIVERY'
                  ? 'Delivery'
                  : 'Pickup';

              return (
                <div
                  key={order.id}
                  className={`rounded-xl border px-3.5 py-2.5 flex flex-col gap-2.5 transition-colors ${
                    isOverduePending
                      ? 'border-red-400 bg-red-50/70'
                      : isDraftOnline
                      ? 'border-amber-400 bg-amber-50/60'
                      : 'border-cafe-border bg-cafe-surface'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-black text-sm text-cafe-black">
                          #{order.dailyTokenNumber}
                        </span>
                        {activeTab === 'SHIFT' && order.invoiceNumber && (
                          <span className="font-mono text-[11px] font-bold text-cafe-grey">
                            {order.invoiceNumber}
                          </span>
                        )}
                        <span className="text-xs font-semibold text-cafe-grey inline-flex items-center gap-1">
                          ·
                          {isOnline && (
                            order.fulfillmentType === 'DELIVERY'
                              ? <Truck size={11} className="text-cafe-mocha" />
                              : <ShoppingBag size={11} className="text-cafe-mocha" />
                          )}
                          {typeLabel}
                        </span>
                        {isDraftOnline && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-extrabold uppercase">
                            New
                          </span>
                        )}
                        {isOverduePending && (
                          <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-extrabold inline-flex items-center gap-1">
                            <AlertTriangle size={10} />
                            <span>Waiting {elapsedMins}m</span>
                          </span>
                        )}
                        {order.dispatchedAt && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-300 text-sky-800 text-[10px] font-extrabold">
                            OUT FOR DELIVERY
                          </span>
                        )}
                        {order.isEdited && (
                          <span className="text-[11px] font-bold text-orange-700">
                            · Edited
                          </span>
                        )}
                        {(activeTab === 'PUNCHED' || activeTab === 'ONLINE') && order.isReady && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-300 text-emerald-700 text-[10px] font-extrabold">
                            READY
                          </span>
                        )}
                        {activeTab === 'PUNCHED' && !order.isReady && order.isCollected && (
                          <span className="px-2 py-0.5 rounded-md bg-cafe-bg border border-cafe-border text-cafe-grey text-[10px] font-extrabold">
                            SERVED
                          </span>
                        )}
                        {activeTab === 'SHIFT' && (
                          <span
                            className={`text-[11px] font-bold ${
                              order.status === 'PAID'
                                ? 'text-emerald-700'
                                : order.status === 'CANCELLED'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            · {order.status === 'PAID' ? 'Paid' : order.status === 'CANCELLED' ? 'Cancelled' : 'Punched'}
                            {order.paymentMethod ? ` (${order.paymentMethod})` : ''}
                          </span>
                        )}
                        <span className="text-[11px] text-cafe-grey font-medium flex items-center gap-1 ml-auto sm:ml-0">
                          <Clock size={11} />
                          {formatDateTime(order.createdAt)}
                        </span>
                      </div>

                      {/* Online Customer & Delivery Info */}
                      {isOnline && (order.customerName || order.customerPhone || order.deliveryAddress) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-cafe-black font-semibold">
                          {order.customerName && <span>{order.customerName}</span>}
                          {order.customerPhone && (
                            <span className="font-mono text-cafe-grey inline-flex items-center gap-1">
                              <Phone size={10} />
                              {order.customerPhone}
                            </span>
                          )}
                          {order.fulfillmentType === 'DELIVERY' && order.deliveryAddress && (
                            <span className="text-cafe-grey inline-flex items-center gap-1">
                              <MapPin size={10} />
                              {order.deliveryAddress}
                            </span>
                          )}
                          {order.deliveryNotes && (
                            <span className="text-cafe-mocha italic">“{order.deliveryNotes}”</span>
                          )}
                        </div>
                      )}

                      <p className="text-xs text-cafe-grey font-medium truncate">
                        {(order.items || []).map((item: any, idx: number) => {
                          const name = item.productVariant?.product?.name || 'Item';
                          const variant = item.productVariant?.name;
                          const label = variant && variant !== 'Regular' ? `${name} (${variant})` : name;
                          return (
                            <span key={item.id || idx}>
                              {idx > 0 && ', '}
                              {item.quantity}x {label}
                              {item.isEdited && (
                                <span className="ml-1 text-[11px] font-semibold text-orange-700">
                                  (edited)
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <div className="text-right">
                        <span className="font-mono tabular-nums font-black text-sm text-cafe-black block">
                          Rs. {Number(order.grandTotal || 0).toLocaleString()}
                        </span>
                        {isOnline && Number(order.deliveryFee || 0) > 0 && (
                          <span className="font-mono text-[10px] text-cafe-grey">
                            incl. Rs. {Number(order.deliveryFee).toLocaleString()} del.
                          </span>
                        )}
                      </div>

                      {isDraftOnline ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectTarget(order);
                              setRejectReason('');
                              setRejectError('');
                            }}
                            className="h-8 px-2.5 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-red-700 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <Ban size={12} />
                            <span>Reject</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyOrderId(order.id);
                              try {
                                await onAcceptOnlineOrder(order);
                              } finally {
                                setBusyOrderId(null);
                              }
                            }}
                            className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shadow-2xs transition-colors disabled:opacity-50"
                          >
                            <Check size={12} strokeWidth={2.5} />
                            <span>{isBusy ? '...' : 'Accept'}</span>
                          </button>
                        </div>
                      ) : order.status === 'PUNCHED' ? (
                        <div className="flex items-center gap-1 shrink-0 justify-end flex-wrap">
                          {!isOnline && onAddItemsToOrder && (
                            <button
                              type="button"
                              onClick={() => onAddItemsToOrder(order)}
                              title="Add more items"
                              aria-label="Add more items"
                              className="w-7 h-7 rounded-lg border border-cafe-border/90 bg-cafe-bg/60 hover:border-cafe-black hover:bg-cafe-bg text-cafe-black flex items-center justify-center cursor-pointer transition-all"
                            >
                              <Plus size={13} strokeWidth={2.5} />
                            </button>
                          )}
                          {!isOnline && onEditOrder && (
                            <button
                              type="button"
                              onClick={() => onEditOrder(order)}
                              title="Edit order items"
                              aria-label="Edit order items"
                              className="w-7 h-7 rounded-lg border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-800 flex items-center justify-center cursor-pointer transition-all"
                            >
                              <Pencil size={12} strokeWidth={2.5} />
                            </button>
                          )}
                          {(activeTab === 'PUNCHED' || activeTab === 'ONLINE') && onToggleReady && (
                            <button
                              type="button"
                              onClick={() => onToggleReady(order)}
                              title={order.isReady ? 'Ready (click to undo)' : 'Mark Ready'}
                              aria-label={order.isReady ? 'Ready' : 'Mark Ready'}
                              className={`h-7 px-2 rounded-lg border flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-all ${
                                order.isReady
                                  ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-2xs'
                                  : 'bg-emerald-50/80 text-emerald-700 border-emerald-300/80 hover:bg-emerald-100'
                              }`}
                            >
                              <CheckCircle2 size={12} strokeWidth={2.5} />
                              {isOnline && <span>{order.isReady ? 'Ready' : 'Mark Ready'}</span>}
                            </button>
                          )}
                          {isOnline && order.fulfillmentType === 'DELIVERY' && !order.dispatchedAt && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyOrderId(order.id);
                                try {
                                  await onDispatchOnlineOrder(order);
                                } finally {
                                  setBusyOrderId(null);
                                }
                              }}
                              className="h-7 px-2 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                            >
                              <Truck size={12} />
                              <span>{isBusy ? '...' : 'Out for Delivery'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewSlip(order, 'KOT')}
                            title="Print KOT"
                            aria-label="Print KOT"
                            className="h-7 px-2 rounded-lg border border-cafe-border/90 bg-cafe-bg/60 hover:bg-cafe-hover text-[11px] font-bold text-cafe-black flex items-center gap-1 cursor-pointer transition-all"
                          >
                            <ClipboardList size={12} />
                            <span>KOT</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onViewSlip(order, 'RECEIPT')}
                            title="Print Unpaid Customer Bill"
                            aria-label="Print Unpaid Customer Bill"
                            className="h-7 px-2 rounded-lg border border-cafe-border/90 bg-cafe-bg/60 hover:bg-cafe-hover text-[11px] font-bold text-cafe-black flex items-center gap-1 cursor-pointer transition-all"
                          >
                            <ReceiptText size={12} />
                            <span>Bill</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onPayPunchedOrder(order)}
                            className="h-7 px-2.5 rounded-lg bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shadow-2xs transition-all ml-0.5"
                          >
                            <CreditCard size={12} />
                            <span>{isOnline ? 'Collect / COD' : 'Pay'}</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onViewSlip(order, 'RECEIPT')}
                          title="Print Receipt"
                          aria-label="Print Receipt"
                          className="w-7 h-7 rounded-lg border border-cafe-border/90 bg-cafe-bg/60 hover:bg-cafe-hover text-cafe-black flex items-center justify-center cursor-pointer transition-all"
                        >
                          <Printer size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Reject Online Order Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-cafe-border/80 pb-2.5">
              <h3 className="font-black text-sm text-cafe-black">
                Reject Online Order #{rejectTarget.dailyTokenNumber}
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <p className="text-xs text-cafe-grey">
              Select or enter a polite reason. This will be shown on the customer&apos;s order tracking page.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {POLITE_REJECT_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setRejectReason(preset);
                    setRejectError('');
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    rejectReason === preset
                      ? 'border-cafe-black bg-cafe-black text-cafe-bg'
                      : 'border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-cafe-black'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                Reason *
              </label>
              <input
                type="text"
                autoFocus
                maxLength={200}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  setRejectError('');
                }}
                placeholder="Enter reason..."
                className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
            </div>

            {rejectError && <p className="text-xs text-red-600 font-bold">{rejectError}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="flex-1 h-9 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold hover:bg-cafe-hover cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyOrderId === rejectTarget.id}
                className="flex-1 h-9 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {busyOrderId === rejectTarget.id ? '...' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

