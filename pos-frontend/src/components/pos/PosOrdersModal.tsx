import React from 'react';
import { X, Printer, CreditCard, RefreshCw, Clock, CheckCircle2, Plus, Pencil, ReceiptText, ClipboardList } from 'lucide-react';

export type PosOrdersTab = 'PUNCHED' | 'SHIFT';

interface PosOrdersModalProps {
  isOpen: boolean;
  activeTab: PosOrdersTab;
  onChangeTab: (tab: PosOrdersTab) => void;
  punchedOrders: any[];
  shiftOrders: any[];
  loading: boolean;
  error?: string;
  onRefresh: () => void;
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

export const PosOrdersModal: React.FC<PosOrdersModalProps> = ({
  isOpen,
  activeTab,
  onChangeTab,
  punchedOrders,
  shiftOrders,
  loading,
  error,
  onRefresh,
  onPayPunchedOrder,
  onToggleReady,
  onAddItemsToOrder,
  onEditOrder,
  onViewSlip,
  onClose,
}) => {
  if (!isOpen) return null;

  const orders = activeTab === 'PUNCHED' ? punchedOrders : shiftOrders;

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
              {activeTab === 'PUNCHED' ? 'No punched orders pending.' : 'No orders in current shift yet.'}
            </div>
          ) : (
            orders.map((order) => {
              const typeLabel =
                order.orderType === 'DINE_IN'
                  ? order.tableNumber
                    ? `Dine In · ${order.tableNumber}`
                    : 'Dine In'
                  : order.orderType === 'TAKEAWAY'
                  ? 'Takeaway'
                  : 'Online';

              return (
                <div
                  key={order.id}
                  className="rounded-xl border border-cafe-border bg-cafe-surface px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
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
                      <span className="text-xs font-semibold text-cafe-grey">
                        · {typeLabel}
                      </span>
                      {order.isEdited && (
                        <span className="text-[11px] font-bold text-orange-700">
                          · Edited
                        </span>
                      )}
                      {activeTab === 'PUNCHED' && order.isReady && (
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

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <span className="font-mono tabular-nums font-black text-sm text-cafe-black">
                      Rs. {Number(order.grandTotal || 0).toLocaleString()}
                    </span>

                    {order.status === 'PUNCHED' ? (
                      <div className="flex items-center gap-1 shrink-0 justify-end">
                        {onAddItemsToOrder && (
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
                        {onEditOrder && (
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
                        {activeTab === 'PUNCHED' && onToggleReady && (
                          <button
                            type="button"
                            onClick={() => onToggleReady(order)}
                            title={order.isReady ? 'Ready (click to undo)' : 'Mark Ready'}
                            aria-label={order.isReady ? 'Ready' : 'Mark Ready'}
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-all ${
                              order.isReady
                                ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 shadow-2xs'
                                : 'bg-emerald-50/80 text-emerald-700 border-emerald-300/80 hover:bg-emerald-100'
                            }`}
                          >
                            <CheckCircle2 size={13} strokeWidth={2.5} />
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
                          <span>Pay</span>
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
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

