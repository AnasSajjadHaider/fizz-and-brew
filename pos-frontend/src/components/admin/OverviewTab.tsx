import React, { useEffect, useState, useCallback } from 'react';
import { adminApi, AnalyticsPeriod, AnalyticsSummary, SalesTrendPoint } from '../../services/adminApi';
import { DollarSign, ShoppingBag, AlertTriangle, Users, RefreshCw, Clock, Truck, Award, BarChart3, Globe, Layers, Flame, PackageX, ArrowUpDown } from 'lucide-react';
import { useShiftTimer } from '../../hooks/useShiftTimer';
import { NewBadge } from './NewBadge';

interface OverviewTabProps {
  onSelectTab: (tab: 'staff' | 'inventory' | 'menu' | 'shifts' | 'vendors') => void;
}

const PERIOD_OPTIONS: Array<{ id: AnalyticsPeriod; label: string; shortLabel: string }> = [
  { id: 'today', label: 'Today', shortLabel: 'Today' },
  { id: 'week', label: 'This Week', shortLabel: 'This Week' },
  { id: 'month', label: 'This Month', shortLabel: 'This Month' },
  { id: 'year', label: 'This Year', shortLabel: 'This Year' },
  { id: 'all', label: 'All Time', shortLabel: 'All Time' },
];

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
    <div className="p-3.5 sm:p-5 rounded-2xl border border-cafe-black/80 bg-cafe-surface shadow-sm space-y-3.5 sm:space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-cafe-border/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse shrink-0"></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-black text-base tracking-tight text-cafe-black truncate">{activeShift.cashierName}</span>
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
        <div className="flex items-center justify-between sm:justify-start gap-2 bg-green-50/80 border border-green-200 px-3 py-1.5 rounded-xl text-green-900 shrink-0">
          <div className="flex items-center gap-1.5">
            <Clock size={14} className="text-green-700" />
            <span className="text-[9px] font-bold uppercase tracking-widest sm:hidden text-green-800">
              Elapsed
            </span>
          </div>
          <div>
            <span className="hidden sm:block text-[9px] font-bold uppercase tracking-widest text-green-800 leading-tight">
              Elapsed
            </span>
            <span className="font-mono tabular-nums font-black text-sm tracking-tight">{elapsed}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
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
            className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black font-bold text-xs transition-all cursor-pointer"
          >
            Audit Shift
          </button>
        </div>
      </div>
    </div>
  );
};

const SalesVolumeChart: React.FC<{
  points: SalesTrendPoint[];
  period: AnalyticsPeriod;
  periodLabel: string;
  onPeriodChange: (next: AnalyticsPeriod) => void;
}> = ({ points, period, periodLabel, onPeriodChange }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  // Auto-scroll horizontally to the latest (rightmost) bars when period/data changes
  useEffect(() => {
    setHoveredIdx(null);
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [period, points.length]);

  const maxRevenue = points.length > 0 ? Math.max(...points.map((p) => p.revenue), 0) : 0;
  const peakPoint = points.reduce<SalesTrendPoint | null>(
    (best, cur) => (!best || cur.revenue > best.revenue ? cur : best),
    null
  );
  const activePoint = hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : peakPoint;

  const granularityNote =
    period === 'today'
      ? 'Today · Hourly (scroll ↔)'
      : period === 'week'
        ? 'All Weeks · Weekly (scroll ↔)'
        : period === 'month'
          ? 'All Months · Monthly (scroll ↔)'
          : period === 'year'
            ? 'All Years · Yearly (scroll ↔)'
            : 'All Time · Daily (scroll ↔)';

  return (
    <div className="p-3.5 sm:p-5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-3.5 sm:space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <BarChart3 size={16} className="text-cafe-black shrink-0" />
          <div>
            <h3 className="text-xs font-black uppercase tracking-widest text-cafe-black">
              Sales Volume
            </h3>
            <p className="text-[11px] text-cafe-grey">{granularityNote}</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <div
            role="group"
            aria-label="Chart timeframe"
            className="grid grid-cols-5 sm:inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-cafe-border bg-cafe-bg/70 w-full sm:w-auto"
          >
            {(
              [
                { id: 'today', label: 'Daily (Hr)' },
                { id: 'week', label: 'Weekly' },
                { id: 'month', label: 'Monthly' },
                { id: 'year', label: 'Yearly' },
                { id: 'all', label: 'All (Days)' },
              ] as Array<{ id: AnalyticsPeriod; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={period === opt.id}
                onClick={() => onPeriodChange(opt.id)}
                className={`h-7 sm:h-6 px-1.5 sm:px-2 rounded-md text-[10px] font-bold transition-colors cursor-pointer truncate ${period === opt.id
                    ? 'bg-cafe-black text-cafe-bg'
                    : 'text-cafe-grey hover:text-cafe-black'
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {activePoint && (
            <div className="px-3 py-1.5 rounded-xl bg-cafe-bg/80 border border-cafe-border text-xs font-mono tabular-nums flex items-center justify-between sm:justify-start gap-2">
              <span className="font-bold text-cafe-grey">
                {hoveredIdx !== null ? activePoint.label : `Peak (${activePoint.label})`}:
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-cafe-black">
                  Rs. {activePoint.revenue.toLocaleString()}
                </span>
                <span className="text-cafe-grey">({activePoint.ordersCount} orders)</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {points.length === 0 || maxRevenue === 0 ? (
        <div className="h-44 flex items-center justify-center rounded-xl border border-dashed border-cafe-border bg-cafe-bg/30 text-xs text-cafe-grey">
          No paid sales recorded for {periodLabel.toLowerCase()} yet.
        </div>
      ) : (
        <>
          {/* Mobile: Zero-horizontal-scroll full-width fitted bar chart */}
          <div className="md:hidden pt-1">
            <div className="flex items-end gap-1 w-full">
              {points.map((pt, idx) => {
                const heightPct = pt.revenue > 0 ? Math.max(6, Math.round((pt.revenue / maxRevenue) * 100)) : 2;
                const isPeak = peakPoint && pt.label === peakPoint.label && pt.revenue > 0;
                const isHovered = hoveredIdx === idx;
                const labelStep = points.length > 8 ? Math.ceil(points.length / 4) : 1;
                const showLabel =
                  idx === 0 ||
                  idx === points.length - 1 ||
                  isHovered ||
                  (points.length <= 8) ||
                  (idx % labelStep === 0 && idx < points.length - 1);
                return (
                  <button
                    key={`${pt.label}-${idx}`}
                    type="button"
                    onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
                    aria-label={`${pt.label}: Rs. ${pt.revenue.toLocaleString()} (${pt.ordersCount} orders)`}
                    className="flex-1 min-w-0 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-hidden"
                  >
                    <div className="w-full h-36 flex items-end justify-center border-b border-cafe-border pt-2">
                      <div
                        className={`w-full max-w-[22px] rounded-t-md transition-all duration-200 ${pt.revenue === 0
                            ? 'bg-cafe-border/50'
                            : isHovered
                              ? 'bg-cafe-mocha'
                              : isPeak
                                ? 'bg-cafe-black'
                                : 'bg-cafe-black/70'
                          }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[9px] font-mono tabular-nums whitespace-nowrap leading-none ${isHovered ? 'font-black text-cafe-black' : 'text-cafe-grey'
                        }`}
                    >
                      {showLabel ? pt.label : '\u00A0'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop: Preserved scrollable bar chart */}
          <div
            ref={scrollRef}
            className="hidden md:block overflow-x-auto pb-2"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <div className="inline-flex items-end gap-2 min-w-full px-1">
              {points.map((pt, idx) => {
                const heightPct = pt.revenue > 0 ? Math.max(6, Math.round((pt.revenue / maxRevenue) * 100)) : 2;
                const isPeak = peakPoint && pt.label === peakPoint.label && pt.revenue > 0;
                const isHovered = hoveredIdx === idx;
                return (
                  <button
                    key={`${pt.label}-${idx}`}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    aria-label={`${pt.label}: Rs. ${pt.revenue.toLocaleString()} (${pt.ordersCount} orders)`}
                    className="w-10 sm:w-11 shrink-0 flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-hidden"
                  >
                    <div className="w-full h-36 flex items-end justify-center border-b border-cafe-border pt-2">
                      <div
                        className={`w-7 sm:w-8 rounded-t-md transition-all duration-200 ${pt.revenue === 0
                            ? 'bg-cafe-border/50'
                            : isHovered
                              ? 'bg-cafe-mocha'
                              : isPeak
                                ? 'bg-cafe-black'
                                : 'bg-cafe-black/70 group-hover:bg-cafe-black'
                          }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-cafe-grey whitespace-nowrap">
                      {pt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const OverviewTab: React.FC<OverviewTabProps> = ({ onSelectTab }) => {
  const [period, setPeriod] = useState<AnalyticsPeriod>('today');
  // SWR: Initialize instantly from sessionStorage cache so refresh / period switch is 0ms
  const [data, setData] = useState<AnalyticsSummary | null>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_analytics_today');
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
  const [itemFilter, setItemFilter] = useState<'all' | 'zero' | 'sold'>('all');
  const [itemSort, setItemSort] = useState<'asc' | 'desc'>('asc');

  const fetchSummary = useCallback(async (targetPeriod: AnalyticsPeriod, isManual = false) => {
    if (isManual) setLoading(true);
    setError('');
    try {
      const [summary, taxRes] = await Promise.all([
        adminApi.getAnalyticsSummary(targetPeriod),
        adminApi.getTaxConfig().catch(() => null),
      ]);
      setData(summary);
      if (taxRes?.config) {
        setTaxEnabled(taxRes.config.isEnabled);
        setTaxLabel(taxRes.config.taxLabel || 'SRB Tax');
        setCashRate(String(taxRes.config.cashRate));
        setCardRate(String(taxRes.config.cardRate));
      }
      sessionStorage.setItem(`fb_cache_analytics_${targetPeriod}`, JSON.stringify(summary));
    } catch (err: any) {
      setError(err.message || 'Failed to fetch analytics summary');
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePeriodChange = (nextPeriod: AnalyticsPeriod) => {
    if (nextPeriod === period) return;
    setPeriod(nextPeriod);
    try {
      const cached = sessionStorage.getItem(`fb_cache_analytics_${nextPeriod}`);
      if (cached) {
        setData(JSON.parse(cached));
      }
    } catch {
      // ignore storage errors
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
    fetchSummary(period);
  }, [fetchSummary, period]);

  const activePeriodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || 'Today';
  const ordersCount = data?.ordersCount ?? data?.todayOrdersCount ?? 0;
  const taxCollected = data?.taxCollected ?? data?.todayTaxCollected ?? 0;
  const netSales = data?.netSales ?? Math.max(0, (data?.totalRevenue ?? 0) - taxCollected);
  const avgOrderValue = ordersCount > 0 && data ? Math.round(data.totalRevenue / ordersCount) : 0;
  const topItems = data?.topItems ?? [];
  const maxItemQty = topItems.length > 0 ? Math.max(...topItems.map((i) => i.quantitySold), 1) : 1;

  const channelSummary = data?.channelSummary ?? [];
  const totalChannelRevenue = channelSummary.reduce((sum, c) => sum + c.revenue, 0);
  const peakHours = data?.peakHours ?? [];
  const topPeakHour = peakHours.reduce<(typeof peakHours)[number] | null>(
    (best, cur) => (!best || cur.ordersCount > best.ordersCount || (cur.ordersCount === best.ordersCount && cur.revenue > best.revenue) ? cur : best),
    null
  );
  const maxPeakHourOrders = peakHours.length > 0 ? Math.max(...peakHours.map((h) => h.ordersCount), 1) : 1;
  const allItemSales = data?.itemSales ?? [];
  const deadItemsCount = data?.deadItemsCount ?? allItemSales.filter((i) => i.quantitySold === 0).length;
  const soldItemsCount = allItemSales.filter((i) => i.quantitySold > 0).length;
  const filteredItemSales = allItemSales
    .filter((item) => {
      if (itemFilter === 'zero') return item.quantitySold === 0;
      if (itemFilter === 'sold') return item.quantitySold > 0;
      return true;
    })
    .slice()
    .sort((a, b) => {
      const qtyDiff = itemSort === 'asc' ? a.quantitySold - b.quantitySold : b.quantitySold - a.quantitySold;
      if (qtyDiff !== 0) return qtyDiff;
      const revDiff = itemSort === 'asc' ? a.revenue - b.revenue : b.revenue - a.revenue;
      if (revDiff !== 0) return revDiff;
      return a.productName.localeCompare(b.productName);
    });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header with Period Selector & Refresh button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-black tracking-tight text-cafe-black">Overview</h2>
          <button
            onClick={() => fetchSummary(period, true)}
            disabled={loading}
            className="sm:hidden h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div
            role="group"
            aria-label="Analytics period"
            className="grid grid-cols-5 sm:inline-flex items-center gap-1 p-1 rounded-xl border border-cafe-border bg-cafe-surface w-full sm:w-auto"
          >
            {PERIOD_OPTIONS.map((opt) => {
              const isActive = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handlePeriodChange(opt.id)}
                  className={`h-8 sm:h-7 px-1.5 sm:px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-cafe-black truncate ${isActive
                    ? 'bg-cafe-black text-cafe-bg'
                    : 'text-cafe-grey hover:text-cafe-black hover:bg-cafe-bg/60'
                    }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => fetchSummary(period, true)}
            disabled={loading}
            className="hidden sm:flex h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold items-center gap-1.5 transition-colors cursor-pointer"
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

      {/* Dedicated Active Shift Live Telemetry Monitor */}
      <ActiveShiftLiveCard activeShift={data?.activeShift} onSelectTab={onSelectTab} />

      {/* Compact SRB Tax Settings Bar */}
      <form
        onSubmit={handleSaveTax}
        className="px-3.5 sm:px-4 py-3 sm:py-2.5 rounded-2xl border border-cafe-border bg-cafe-surface flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 text-xs shadow-xs"
      >
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <input
            type="text"
            value={taxLabel}
            onChange={(e) => setTaxLabel(e.target.value)}
            maxLength={32}
            aria-label="Tax Label"
            placeholder="SRB Tax"
            className="flex-1 min-w-0 sm:w-28 sm:flex-initial h-9 sm:h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 font-black text-cafe-black tracking-tight focus:border-cafe-black focus:outline-hidden"
          />
          <button
            type="button"
            onClick={() => setTaxEnabled((v) => !v)}
            className={`h-8 sm:h-6 px-3 sm:px-2.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${taxEnabled
              ? 'bg-cafe-black text-cafe-bg'
              : 'bg-cafe-bg border border-cafe-border text-cafe-grey'
              }`}
          >
            {taxEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="grid grid-cols-[1fr_1fr_auto] sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
          <label className="flex items-center justify-between sm:justify-start gap-1.5 font-bold text-cafe-grey text-[11px]">
            <span>Cash %</span>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={cashRate}
              onChange={(e) => setCashRate(e.target.value)}
              className="w-16 h-9 sm:h-8 px-2 rounded-lg border border-cafe-border bg-cafe-bg/70 font-mono tabular-nums font-bold text-center text-cafe-black focus:border-cafe-black focus:outline-hidden"
            />
          </label>
          <label className="flex items-center justify-between sm:justify-start gap-1.5 font-bold text-cafe-grey text-[11px]">
            <span>Card %</span>
            <input
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={cardRate}
              onChange={(e) => setCardRate(e.target.value)}
              className="w-16 h-9 sm:h-8 px-2 rounded-lg border border-cafe-border bg-cafe-bg/70 font-mono tabular-nums font-bold text-center text-cafe-black focus:border-cafe-black focus:outline-hidden"
            />
          </label>
          <button
            type="submit"
            disabled={taxSaving}
            className="h-9 sm:h-8 px-3.5 rounded-xl bg-cafe-black text-cafe-bg font-bold hover:bg-cafe-mocha disabled:opacity-50 transition-colors cursor-pointer"
          >
            {taxSaved ? 'Saved' : taxSaving ? '...' : 'Save'}
          </button>
        </div>
      </form>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
        {/* Card 1: Period Sales + Net/Tax Split */}
        <div className="p-3.5 sm:p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-2 shadow-xs col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-bold uppercase tracking-widest">{activePeriodLabel} Sales</span>
            <DollarSign size={15} className="text-cafe-black/70" />
          </div>
          <div className="text-2xl font-black tracking-tight tabular-nums text-cafe-black">
            Rs. {data ? data.totalRevenue.toLocaleString() : '---'}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
            <span className="text-cafe-grey">
              Net <strong className="text-cafe-black">Rs. {data ? netSales.toLocaleString() : 0}</strong>
            </span>
            <span className="text-cafe-grey">·</span>
            <span className="text-cafe-grey">
              Tax <strong className="text-cafe-black">Rs. {taxCollected.toLocaleString()}</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-cafe-grey tabular-nums pt-0.5 border-t border-cafe-border/50">
            <span>Cash {data ? data.totalCash.toLocaleString() : 0}</span>
            <span>·</span>
            <span>Card {data ? data.totalCard.toLocaleString() : 0}</span>
            <span>·</span>
            <span>Digital {data?.totalDigital ? data.totalDigital.toLocaleString() : 0}</span>
          </div>
        </div>

        {/* Card 2: Paid Orders & Average Order Value */}
        <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-2 shadow-xs">
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-bold uppercase tracking-widest">Paid Orders</span>
            <ShoppingBag size={15} className="text-cafe-black/70" />
          </div>
          <div className="text-2xl font-black tracking-tight tabular-nums text-cafe-black">
            {data ? ordersCount.toLocaleString() : '---'}
          </div>
          <p className="text-[11px] text-cafe-grey tabular-nums">
            {activePeriodLabel} · Avg Rs. {avgOrderValue.toLocaleString()}
          </p>
        </div>

        {/* Website Online & Brew Buddy Revenue Split */}
        <div className="p-4 rounded-2xl border border-cafe-border bg-cafe-surface space-y-2 shadow-xs col-span-2 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-cafe-grey">
              <Globe size={15} className="text-cafe-black/70" />
              <span className="text-[10px] font-bold uppercase tracking-widest">
                Website Online Breakdown ({activePeriodLabel})
              </span>
            </div>
            <span className="text-[11px] font-bold text-cafe-grey tabular-nums">
              {data ? (data.onlineOrdersCount ?? 0).toLocaleString() : '---'} Online Paid Orders
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="px-3 py-2 rounded-xl bg-cafe-bg/60 border border-cafe-border/70 flex items-center justify-between">
              <span className="text-xs font-bold text-cafe-grey">Total Online</span>
              <span className="text-sm font-black tabular-nums text-cafe-black">
                Rs. {data ? Math.round((data.buddyRevenue ?? 0) + (data.onlineDirectRevenue ?? 0)).toLocaleString() : '---'}
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cafe-black">
                Brew Buddy
                <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white leading-none">
                  BUDDY
                </span>
              </span>
              <span className="text-sm font-black tabular-nums text-emerald-700">
                Rs. {data ? (data.buddyRevenue ?? 0).toLocaleString() : '---'}
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-cafe-bg/60 border border-cafe-border/70 flex items-center justify-between">
              <span className="text-xs font-bold text-cafe-grey">Website Direct</span>
              <span className="text-sm font-black tabular-nums text-cafe-black">
                Rs. {data ? (data.onlineDirectRevenue ?? 0).toLocaleString() : '---'}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Vendor Snapshot (Payable + Period Paid) */}
        <div
          onClick={() => onSelectTab('vendors')}
          className={`p-4 rounded-2xl border cursor-pointer transition-all shadow-xs space-y-2 ${data && (data.vendorPayable ?? 0) > 0
            ? 'border-amber-300/90 bg-amber-50/40 hover:bg-amber-50/70'
            : 'border-cafe-border bg-cafe-surface hover:border-cafe-black/50'
            }`}
        >
          <div className="flex items-center justify-between text-cafe-grey">
            <span className="text-[10px] font-bold uppercase tracking-widest">Vendor Payable</span>
            <Truck
              size={15}
              className={data && (data.vendorPayable ?? 0) > 0 ? 'text-amber-700' : 'text-cafe-black/70'}
            />
          </div>
          <div className="text-2xl font-black tracking-tight tabular-nums text-cafe-black">
            Rs. {data ? (data.vendorPayable ?? 0).toLocaleString() : '---'}
          </div>
          <p className="text-[11px] text-cafe-grey tabular-nums">
            {data?.payableVendorsCount ?? 0} to pay · Paid{' '}
            <strong className="text-emerald-700">Rs. {(data?.vendorPaid ?? 0).toLocaleString()}</strong>
          </p>
        </div>

        {/* Card 4: Low Stock Alerts */}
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

        {/* Card 5: Active Open Shifts */}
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

      {/* Sales Volume Graph */}
      <SalesVolumeChart
        points={data?.salesTrend ?? []}
        period={period}
        periodLabel={activePeriodLabel}
        onPeriodChange={handlePeriodChange}
      />

      {/* Channel Summary & Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Channel Summary */}
        <div className="p-4 sm:p-5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-cafe-black" />
              <h3 className="text-xs font-black uppercase tracking-widest text-cafe-black">
                Channel Summary
              </h3>
              <NewBadge />
            </div>
            <span className="text-[11px] font-bold text-cafe-grey">{activePeriodLabel}</span>
          </div>

          {channelSummary.every((c) => c.ordersCount === 0) ? (
            <div className="py-5 text-center text-xs text-cafe-grey">
              No paid orders recorded for {activePeriodLabel.toLowerCase()}.
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {channelSummary.map((ch) => {
                const label =
                  ch.orderType === 'DINE_IN'
                    ? 'Dine-In'
                    : ch.orderType === 'TAKEAWAY'
                    ? 'Takeaway'
                    : 'Online / Delivery';
                const pct =
                  totalChannelRevenue > 0 ? Math.round((ch.revenue / totalChannelRevenue) * 100) : 0;
                const barWidth = ch.revenue > 0 ? Math.max(4, pct) : 0;
                return (
                  <div key={ch.orderType} className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-cafe-black">{label}</span>
                        <span className="text-[11px] font-mono tabular-nums text-cafe-grey">
                          {ch.ordersCount} {ch.ordersCount === 1 ? 'order' : 'orders'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 font-mono tabular-nums">
                        <span className="text-[11px] font-bold text-cafe-grey">{pct}%</span>
                        <span className="font-black text-cafe-black min-w-[82px] text-right">
                          Rs. {ch.revenue.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-cafe-bg overflow-hidden">
                      <div
                        className="h-full rounded-full bg-cafe-black/85 transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Peak Hours */}
        <div className="p-4 sm:p-5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame size={16} className="text-amber-600" />
              <h3 className="text-xs font-black uppercase tracking-widest text-cafe-black">
                Peak Rush Hours
              </h3>
              <NewBadge />
            </div>
            {topPeakHour ? (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-extrabold text-amber-900 tabular-nums">
                Busiest: {topPeakHour.label} ({topPeakHour.ordersCount} orders)
              </span>
            ) : (
              <span className="text-[11px] font-bold text-cafe-grey">{activePeriodLabel}</span>
            )}
          </div>

          {peakHours.length === 0 ? (
            <div className="py-5 text-center text-xs text-cafe-grey">
              No hourly order activity recorded for {activePeriodLabel.toLowerCase()}.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {peakHours.map((h) => {
                const isPeak = topPeakHour?.hour === h.hour;
                const barPct = Math.max(6, Math.round((h.ordersCount / maxPeakHourOrders) * 100));
                return (
                  <div key={h.hour} className="flex items-center gap-2.5 text-xs">
                    <span
                      className={`w-12 shrink-0 font-mono tabular-nums text-[11px] ${
                        isPeak ? 'font-black text-amber-700' : 'font-bold text-cafe-grey'
                      }`}
                    >
                      {h.label}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-cafe-bg overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isPeak ? 'bg-amber-500' : 'bg-cafe-black/75'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono tabular-nums font-bold text-cafe-black shrink-0">
                      {h.ordersCount} ord
                    </span>
                    <span className="w-20 text-right font-mono tabular-nums text-cafe-grey shrink-0 hidden sm:inline">
                      Rs. {h.revenue.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top 5 Best-Selling Items & Dead / Zero-Sales Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award size={16} className="text-cafe-black" />
              <h3 className="text-xs font-black uppercase tracking-widest text-cafe-black">
                Top 5 Best-Selling Items
              </h3>
            </div>
            <span className="text-[11px] font-bold text-cafe-grey">{activePeriodLabel}</span>
          </div>

          {topItems.length === 0 ? (
            <div className="py-5 text-center text-xs text-cafe-grey">
              No paid item sales recorded for {activePeriodLabel.toLowerCase()}.
            </div>
          ) : (
            <div className="divide-y divide-cafe-border/60">
              {topItems.map((item, idx) => {
                const barPct = Math.max(6, Math.round((item.quantitySold / maxItemQty) * 100));
                return (
                  <div
                    key={`${item.productName}-${item.variantName}`}
                    className="py-2.5 first:pt-1 last:pb-1 flex items-center gap-3 text-xs"
                  >
                    <span className="w-5 h-5 rounded-md bg-cafe-bg border border-cafe-border font-mono tabular-nums font-black text-[11px] text-cafe-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-0.5 sm:gap-2">
                        <span className="font-bold text-cafe-black truncate">
                          {item.productName}{' '}
                          <span className="font-medium text-cafe-grey">— {item.variantName}</span>
                        </span>
                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 font-mono tabular-nums">
                          <span className="font-bold text-cafe-black">{item.quantitySold} sold</span>
                          <span className="text-cafe-grey sm:w-24 text-right">
                            Rs. {item.revenue.toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-cafe-bg overflow-hidden">
                        <div
                          className="h-full rounded-full bg-cafe-black/80 transition-all duration-300"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Item Sales & Dead Stock (Filterable + ASC/DESC Sortable) */}
        <div className="p-4 sm:p-5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PackageX size={16} className="text-red-600" />
              <h3 className="text-xs font-black uppercase tracking-widest text-cafe-black">
                Item Sales &amp; Dead Stock
              </h3>
              <NewBadge />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setItemSort((s) => (s === 'asc' ? 'desc' : 'asc'))}
                className="h-7 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-[11px] font-bold text-cafe-black flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Toggle sort order"
              >
                <ArrowUpDown size={12} />
                <span>{itemSort === 'asc' ? 'Low → High' : 'High → Low'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('menu')}
                className="text-[11px] font-bold text-cafe-grey hover:text-cafe-black underline cursor-pointer"
              >
                Menu
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${allItemSales.length})` },
                { id: 'zero', label: `0 Sales (${deadItemsCount})` },
                { id: 'sold', label: `Sold (${soldItemsCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setItemFilter(opt.id)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  itemFilter === opt.id
                    ? 'bg-cafe-black text-cafe-bg'
                    : 'bg-cafe-bg/70 border border-cafe-border text-cafe-grey hover:text-cafe-black'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredItemSales.length === 0 ? (
            <div className="py-5 text-center text-xs text-cafe-grey">
              {itemFilter === 'zero'
                ? `Every active menu item sold at least once (${activePeriodLabel.toLowerCase()}).`
                : `No matching items for ${activePeriodLabel.toLowerCase()}.`}
            </div>
          ) : (
            <div className="divide-y divide-cafe-border/60 max-h-72 overflow-y-auto pr-1">
              {filteredItemSales.map((item) => {
                const qtyBadgeClass =
                  item.quantitySold === 0
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : item.quantitySold <= 2
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-cafe-bg border-cafe-border text-cafe-black';
                return (
                  <div
                    key={item.variantId}
                    className="py-2 first:pt-1 last:pb-1 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-cafe-black truncate block">
                        {item.productName}{' '}
                        <span className="font-medium text-cafe-grey">— {item.variantName}</span>
                      </span>
                      <span className="text-[10px] font-semibold text-cafe-grey">
                        {item.categoryName} · Rs. {item.price.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${qtyBadgeClass}`}
                      >
                        {item.quantitySold} sold
                      </span>
                      <span className="text-cafe-grey w-20 text-right hidden sm:inline">
                        Rs. {item.revenue.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

