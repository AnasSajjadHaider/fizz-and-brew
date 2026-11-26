import React, { useEffect, useState } from 'react';
import { adminApi, AnalyticsSummary } from '../../services/adminApi';
import { DollarSign, ShoppingBag, AlertTriangle, Users, RefreshCw, Clock } from 'lucide-react';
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
      <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface flex items-center justify-between text-xs shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-cafe-bg/80 border border-cafe-border/70 flex items-center justify-center text-cafe-grey">
            <Clock size={15} />
          </div>
          <div>
            <span className="font-bold text-sm tracking-tight block text-cafe-black">Register Closed</span>
            <span className="text-[11px] text-cafe-grey">Open from POS.</span>
          </div>
        </div>
        <button
          onClick={() => onSelectTab('shifts')}
          className="h-8 px-3.5 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover font-bold text-xs transition-colors cursor-pointer"
        >
          Past Shifts
        </button>
      </div>
    );
  }

  const startedTimeStr = new Date(activeShift.startTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-cafe-black/80 bg-cafe-surface shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-cafe-border/80">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse shrink-0"></span>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-base tracking-tight text-cafe-black">{activeShift.cashierName}</span>
              <span className="font-mono text-[11px] text-cafe-grey">@{activeShift.cashierUsername}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-green-100 text-green-900 border border-green-300">
                ACTIVE
              </span>
            </div>
            <span className="text-[11px] text-cafe-grey">
              Started <span className="font-bold text-cafe-black tabular-nums">{startedTimeStr}</span>
            </span>
          </div>
        </div>

        {/* Live Elapsed Duration Box */}
        <div className="flex items-center gap-2 bg-green-50/80 border border-green-200 px-3 py-1.5 rounded-xl text-green-900 shrink-0">
          <Clock size={14} className="text-green-700" />
          <div>
            <span className="text-[9px] font-bold uppercase tracking-widest block text-green-800 leading-tight">
              Elapsed
            </span>
            <span className="font-mono tabular-nums font-black text-sm tracking-tight">{elapsed}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-2.5 rounded-xl bg-cafe-bg/40 border border-cafe-border/60">
          <span className="text-cafe-grey font-bold uppercase tracking-widest text-[9px] block mb-0.5">
            Float
          </span>
          <span className="font-mono tabular-nums font-bold text-sm text-cafe-black">
            Rs. {Number(activeShift.openingFloat || 0).toLocaleString()}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-cafe-bg/40 border border-cafe-border/60">
          <span className="text-cafe-grey font-bold uppercase tracking-widest text-[9px] block mb-0.5">
            Sales
          </span>
          <span className="font-mono tabular-nums font-extrabold text-sm text-green-700">
            Rs. {Number(activeShift.totalSales || 0).toLocaleString()}
          </span>
        </div>
        <div className="p-2.5 rounded-xl bg-cafe-bg/40 border border-cafe-border/60">
          <span className="text-cafe-grey font-bold uppercase tracking-widest text-[9px] block mb-0.5">
            Orders
          </span>
          <span className="font-mono tabular-nums font-extrabold text-sm text-cafe-black">
            {activeShift.ordersCount || 0}
          </span>
        </div>
        <div className="flex justify-end items-center">
          <button
            onClick={() => onSelectTab('shifts')}
            className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black font-bold text-xs transition-all cursor-pointer"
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
  const [taxLabel, setTaxLabel] = useState('SRB Tax');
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
        setTaxLabel(taxRes.config.taxLabel || 'SRB Tax');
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
        taxLabel: taxLabel.trim() || 'SRB Tax',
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
    <div className="space-y-5">
      {/* Header with Refresh button */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black tracking-tight text-cafe-black">Overview</h2>
        <button
          onClick={() => fetchSummary(true)}
          disabled={loading}
          className="h-8 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Dedicated Active Shift Live Telemetry Monitor */}
      <ActiveShiftLiveCard activeShift={data?.activeShift} onSelectTab={onSelectTab} />

      {/* Compact SRB Tax Settings Bar */}
      <form
        onSubmit={handleSaveTax}
        className="px-4 py-2.5 rounded-2xl border border-cafe-border bg-cafe-surface flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs"
      >
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            value={taxLabel}
            onChange={(e) => setTaxLabel(e.target.value)}
            maxLength={32}
            aria-label="Tax Label"
            placeholder="SRB Tax"
            className="w-28 h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 font-black text-cafe-black tracking-tight focus:border-cafe-black focus:outline-hidden"
          />
          <button
            type="button"
            onClick={() => setTaxEnabled((v) => !v)}
            className={`h-6 px-2.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${taxEnabled
                ? 'bg-cafe-black text-cafe-bg'
                : 'bg-cafe-bg border border-cafe-border text-cafe-grey'
              }`}
          >
            {taxEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-1.5 font-bold text-cafe-grey text-[11px]">
            <span>Cash %</span>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={cashRate}
              onChange={(e) => setCashRate(e.target.value)}
              className="w-16 h-8 px-2 rounded-lg border border-cafe-border bg-cafe-bg/70 font-mono tabular-nums font-bold text-center text-cafe-black focus:border-cafe-black focus:outline-hidden"
            />
          </label>
          <label className="flex items-center gap-1.5 font-bold text-cafe-grey text-[11px]">
            <span>Card %</span>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={cardRate}
              onChange={(e) => setCardRate(e.target.value)}
              className="w-16 h-8 px-2 rounded-lg border border-cafe-border bg-cafe-bg/70 font-mono tabular-nums font-bold text-center text-cafe-black focus:border-cafe-black focus:outline-hidden"
            />
          </label>
          <button
            type="submit"
            disabled={taxSaving}
            className="h-8 px-3.5 rounded-xl bg-cafe-black text-cafe-bg font-bold hover:bg-cafe-mocha disabled:opacity-50 transition-colors cursor-pointer"
          >
            {taxSaved ? 'Saved' : taxSaving ? '...' : 'Save'}
          </button>
        </div>
      </form>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Today Revenue */}
        <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-bold uppercase tracking-widest">Today Sales</span>
            <DollarSign size={15} className="text-cafe-black/70" />
          </div>
          <div className="text-2xl font-black tracking-tight tabular-nums text-cafe-black">
            Rs. {data ? data.totalRevenue.toLocaleString() : '---'}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-cafe-grey tabular-nums">
            <span>Cash {data ? data.totalCash.toLocaleString() : 0}</span>
            <span>·</span>
            <span>Card {data ? data.totalCard.toLocaleString() : 0}</span>
            <span>·</span>
            <span>Digital {data?.totalDigital ? data.totalDigital.toLocaleString() : 0}</span>
            <span>·</span>
            <span className="font-bold text-cafe-black">
              Tax {data?.todayTaxCollected ? data.todayTaxCollected.toLocaleString() : 0}
            </span>
          </div>
        </div>

        {/* Card 2: Today Orders */}
        <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-bold uppercase tracking-widest">Paid Orders</span>
            <ShoppingBag size={15} className="text-cafe-black/70" />
          </div>
          <div className="text-2xl font-black tracking-tight tabular-nums text-cafe-black">
            {data ? data.todayOrdersCount : '---'}
          </div>
          <p className="text-[11px] text-cafe-grey">Today</p>
        </div>

        {/* Card 3: Low Stock Alerts */}
        <div
          onClick={() => onSelectTab('inventory')}
          className={`p-4 rounded-2xl border cursor-pointer transition-all shadow-xs space-y-2 ${data && data.lowStockCount > 0
              ? 'border-amber-400 bg-amber-50/70 hover:bg-amber-50'
              : 'border-cafe-border bg-cafe-surface hover:border-cafe-black/50'
            }`}
        >
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-bold uppercase tracking-widest">Stock Alerts</span>
            <AlertTriangle
              size={15}
              className={data && data.lowStockCount > 0 ? 'text-amber-600' : 'text-cafe-black/70'}
            />
          </div>
          <div className="text-2xl font-black tracking-tight tabular-nums flex items-baseline gap-2 text-cafe-black">
            <span>{data ? data.lowStockCount : '---'}</span>
            {data && data.negativeStockCount > 0 && (
              <span className="text-xs font-bold text-red-600">
                ({data.negativeStockCount} Neg)
              </span>
            )}
          </div>
          <p className="text-[11px] text-cafe-grey">Low / negative</p>
        </div>

        {/* Card 4: Active Open Shifts */}
        <div
          onClick={() => onSelectTab('shifts')}
          className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface hover:border-cafe-black/50 cursor-pointer transition-all shadow-xs space-y-2"
        >
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-bold uppercase tracking-widest">Active Tills</span>
            <Users size={15} className="text-cafe-black/70" />
          </div>
          <div className="text-2xl font-black tracking-tight tabular-nums text-cafe-black">
            {data ? data.activeCashiersCount : '---'}
          </div>
          <p className="text-[11px] text-cafe-grey">Open now</p>
        </div>
      </div>
    </div>
  );
};

