import React, { useEffect, useState } from 'react';
import { adminApi, AnalyticsSummary } from '../../services/adminApi';
import { DollarSign, ShoppingBag, AlertTriangle, Users, Layers, RefreshCw, Clock } from 'lucide-react';
import { useShiftTimer } from '../../hooks/useShiftTimer';

interface OverviewTabProps {
  onSelectTab: (tab: 'staff' | 'inventory' | 'menu' | 'shifts') => void;
}

const ActiveShiftLiveCard: React.FC<{ activeShift?: any; onSelectTab: any }> = ({
  activeShift,
  onSelectTab,
}) => {
  const elapsed = useShiftTimer(activeShift?.startTime);

  if (!activeShift) {
    return (
      <div className="p-4 rounded-xl border border-cafe-border bg-cafe-surface flex items-center justify-between text-xs shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-cafe-grey">
            <Clock size={16} />
          </div>
          <div>
            <span className="font-bold text-sm block">No Register Currently Open</span>
            <span className="text-cafe-grey">Shifts can be started by cashiers from the POS Counter.</span>
          </div>
        </div>
        <button
          onClick={() => onSelectTab('shifts')}
          className="h-8 px-3 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover font-bold text-xs cursor-pointer"
        >
          View Past Shifts
        </button>
      </div>
    );
  }

  const startedTimeStr = new Date(activeShift.startTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="p-4 rounded-xl border border-cafe-black bg-cafe-surface shadow-xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-cafe-border">
        <div className="flex items-center gap-2.5">
          <span className="w-3 h-3 rounded-full bg-green-500 animate-pulse shrink-0"></span>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-base">{activeShift.cashierName}</span>
              <span className="font-mono text-xs text-cafe-grey">@{activeShift.cashierUsername}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-green-100 text-green-900 border border-green-300">
                ACTIVE ON TILL
              </span>
            </div>
            <span className="text-xs text-cafe-grey">
              Started Today At: <span className="font-bold text-cafe-black">{startedTimeStr}</span>
            </span>
          </div>
        </div>

        {/* Live Elapsed Duration Box */}
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 px-3.5 py-1.5 rounded-lg text-green-900 shrink-0">
          <Clock size={16} className="text-green-700" />
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider block text-green-800 leading-tight">
              Live Duration
            </span>
            <span className="font-mono font-black text-sm tracking-wide">{elapsed}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
        <div>
          <span className="text-cafe-grey font-bold uppercase tracking-wider text-[10px] block">
            Opening Float
          </span>
          <span className="font-mono font-bold text-sm">
            Rs. {Number(activeShift.openingFloat || 0).toLocaleString()}
          </span>
        </div>
        <div>
          <span className="text-cafe-grey font-bold uppercase tracking-wider text-[10px] block">
            Shift Gross Sales
          </span>
          <span className="font-mono font-extrabold text-sm text-green-700">
            Rs. {Number(activeShift.totalSales || 0).toLocaleString()}
          </span>
        </div>
        <div>
          <span className="text-cafe-grey font-bold uppercase tracking-wider text-[10px] block">
            Billed Orders
          </span>
          <span className="font-mono font-extrabold text-sm">
            {activeShift.ordersCount || 0} Orders
          </span>
        </div>
        <div className="flex justify-end items-center">
          <button
            onClick={() => onSelectTab('shifts')}
            className="h-8 px-3 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-black hover:text-cafe-bg font-bold text-xs transition-colors cursor-pointer"
          >
            Audit Shift
          </button>
        </div>
      </div>
    </div>
  );
};

export const OverviewTab: React.FC<OverviewTabProps> = ({ onSelectTab }) => {
  // SWR: Initialize instantly from sessionStorage cache so refresh is 0ms
  const [data, setData] = useState<AnalyticsSummary | null>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_analytics');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [taxEnabled, setTaxEnabled] = useState(true);
  const [cashRate, setCashRate] = useState('15');
  const [cardRate, setCardRate] = useState('8');
  const [taxSaving, setTaxSaving] = useState(false);
  const [taxSaved, setTaxSaved] = useState(false);

  const fetchSummary = async (isManual = false) => {
    if (isManual) setLoading(true);
    setError('');
    try {
      const [summary, taxRes] = await Promise.all([
        adminApi.getAnalyticsSummary(),
        adminApi.getTaxConfig().catch(() => null),
      ]);
      setData(summary);
      if (taxRes?.config) {
        setTaxEnabled(taxRes.config.isEnabled);
        setCashRate(String(taxRes.config.cashRate));
        setCardRate(String(taxRes.config.cardRate));
      }
      sessionStorage.setItem('fb_cache_analytics', JSON.stringify(summary));
    } catch (err: any) {
      setError(err.message || 'Failed to fetch analytics summary');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTax = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setTaxSaving(true);
      await adminApi.updateTaxConfig({
        isEnabled: taxEnabled,
        cashRate: Math.max(0, Math.min(50, Number(cashRate) || 0)),
        cardRate: Math.max(0, Math.min(50, Number(cardRate) || 0)),
      });
      setTaxSaved(true);
      setTimeout(() => setTaxSaved(false), 1800);
    } catch (err: any) {
      setError(err.message || 'Failed to save tax settings');
    } finally {
      setTaxSaving(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header with Refresh button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Executive Overview</h2>
          <p className="text-xs text-cafe-grey">Real-time daily operations and cloud telemetry</p>
        </div>
        <button
          onClick={() => fetchSummary(true)}
          disabled={loading}
          className="h-8 px-3 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Dedicated Active Shift Live Telemetry Monitor */}
      <ActiveShiftLiveCard activeShift={data?.activeShift} onSelectTab={onSelectTab} />

      {/* Compact SRB Tax Settings Bar */}
      <form
        onSubmit={handleSaveTax}
        className="p-3 rounded-xl border border-cafe-border bg-cafe-surface flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs"
      >
        <div className="flex items-center gap-2">
          <span className="font-black text-cafe-black">SRB Tax</span>
          <button
            type="button"
            onClick={() => setTaxEnabled((v) => !v)}
            className={`h-6 px-2.5 rounded-full text-[11px] font-bold cursor-pointer ${
              taxEnabled
                ? 'bg-cafe-black text-cafe-bg'
                : 'bg-cafe-bg border border-cafe-border text-cafe-grey'
            }`}
          >
            {taxEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1 font-bold text-cafe-grey">
            <span>Cash %</span>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={cashRate}
              onChange={(e) => setCashRate(e.target.value)}
              className="w-16 h-8 px-2 rounded border border-cafe-border bg-cafe-bg font-bold text-center text-cafe-black"
            />
          </label>
          <label className="flex items-center gap-1 font-bold text-cafe-grey">
            <span>Card %</span>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={cardRate}
              onChange={(e) => setCardRate(e.target.value)}
              className="w-16 h-8 px-2 rounded border border-cafe-border bg-cafe-bg font-bold text-center text-cafe-black"
            />
          </label>
          <button
            type="submit"
            disabled={taxSaving}
            className="h-8 px-3 rounded bg-cafe-black text-cafe-bg font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {taxSaved ? 'Saved' : taxSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today Revenue */}
        <div className="p-4 rounded-xl border border-cafe-border bg-cafe-surface space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-xs font-bold uppercase tracking-wider">Gross Sales (Today)</span>
            <DollarSign size={16} className="text-cafe-black" />
          </div>
          <div className="text-2xl font-black tracking-tight">
            Rs. {data ? data.totalRevenue.toLocaleString() : '---'}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-cafe-grey">
            <span>Cash: Rs. {data ? data.totalCash.toLocaleString() : 0}</span>
            <span>•</span>
            <span>Card: Rs. {data ? data.totalCard.toLocaleString() : 0}</span>
            <span>•</span>
            <span className="font-bold text-cafe-black">
              Tax: Rs. {data?.todayTaxCollected ? data.todayTaxCollected.toLocaleString() : 0}
            </span>
          </div>
        </div>

        {/* Card 2: Today Orders */}
        <div className="p-4 rounded-xl border border-cafe-border bg-cafe-surface space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-xs font-bold uppercase tracking-wider">Paid Orders</span>
            <ShoppingBag size={16} className="text-cafe-black" />
          </div>
          <div className="text-2xl font-black tracking-tight">
            {data ? data.todayOrdersCount : '---'}
          </div>
          <p className="text-[11px] text-cafe-grey">Settled transactions today</p>
        </div>

        {/* Card 3: Low Stock Alerts */}
        <div
          onClick={() => onSelectTab('inventory')}
          className={`p-4 rounded-xl border cursor-pointer transition-all shadow-xs space-y-2 ${
            data && data.lowStockCount > 0
              ? 'border-amber-400 bg-amber-50/60 hover:bg-amber-50'
              : 'border-cafe-border bg-cafe-surface hover:bg-cafe-hover'
          }`}
        >
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-xs font-bold uppercase tracking-wider">Stock Alerts</span>
            <AlertTriangle
              size={16}
              className={data && data.lowStockCount > 0 ? 'text-amber-600' : 'text-cafe-black'}
            />
          </div>
          <div className="text-2xl font-black tracking-tight flex items-baseline gap-2">
            <span>{data ? data.lowStockCount : '---'}</span>
            {data && data.negativeStockCount > 0 && (
              <span className="text-xs font-bold text-red-600">
                ({data.negativeStockCount} Negative)
              </span>
            )}
          </div>
          <p className="text-[11px] text-cafe-grey">Click to view inventory levels</p>
        </div>

        {/* Card 4: Active Open Shifts */}
        <div
          onClick={() => onSelectTab('shifts')}
          className="p-4 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover cursor-pointer transition-all shadow-xs space-y-2"
        >
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-xs font-bold uppercase tracking-wider">Active Tills</span>
            <Users size={16} className="text-cafe-black" />
          </div>
          <div className="text-2xl font-black tracking-tight">
            {data ? data.activeCashiersCount : '---'}
          </div>
          <p className="text-[11px] text-cafe-grey">Counter shifts currently open</p>
        </div>
      </div>

      {/* Quick Action Navigation Tiles */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-cafe-grey">Management Portals</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => onSelectTab('staff')}
            className="p-4 rounded-xl border border-cafe-border bg-cafe-surface hover:border-cafe-black text-left transition-all group cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5 font-bold text-sm group-hover:text-cafe-black">
              <Users size={16} />
              <span>Staff Management</span>
            </div>
            <p className="text-xs text-cafe-grey leading-relaxed">
              Add cashiers, manage user roles, and toggle access permissions.
            </p>
          </button>

          <button
            onClick={() => onSelectTab('inventory')}
            className="p-4 rounded-xl border border-cafe-border bg-cafe-surface hover:border-cafe-black text-left transition-all group cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5 font-bold text-sm group-hover:text-cafe-black">
              <Layers size={16} />
              <span>Live Inventory & Stock</span>
            </div>
            <p className="text-xs text-cafe-grey leading-relaxed">
              Monitor raw materials, record supplier deliveries, and log wastage.
            </p>
          </button>

          <button
            onClick={() => onSelectTab('menu')}
            className="p-4 rounded-xl border border-cafe-border bg-cafe-surface hover:border-cafe-black text-left transition-all group cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5 font-bold text-sm group-hover:text-cafe-black">
              <ShoppingBag size={16} />
              <span>Menu Availability</span>
            </div>
            <p className="text-xs text-cafe-grey leading-relaxed">
              1-Click instant toggle to mark products or variants out of stock.
            </p>
          </button>

          <button
            onClick={() => onSelectTab('shifts')}
            className="p-4 rounded-xl border border-cafe-border bg-cafe-surface hover:border-cafe-black text-left transition-all group cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5 font-bold text-sm group-hover:text-cafe-black">
              <DollarSign size={16} />
              <span>Shift Audit & Variance</span>
            </div>
            <p className="text-xs text-cafe-grey leading-relaxed">
              Audit cash reconciliation, over/short variances, and shift reports.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
};

