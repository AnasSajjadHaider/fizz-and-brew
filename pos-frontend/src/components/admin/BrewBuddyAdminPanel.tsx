import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Copy,
  Flame,
  RefreshCw,
  Save,
  Sparkles,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../services/api';
import {
  adminApi,
  type BuddyRemoteConfigDTO,
  type BuddyRoiReportDTO,
} from '../../services/adminApi';

interface SimpleProduct {
  id: string;
  name: string;
  categoryName: string;
}

const DEFAULT_REMOTE_CONFIG: BuddyRemoteConfigDTO = {
  enabled: true,
  spotlightProductIds: [],
  mostDemandingProductIds: [],
  upsellThresholdRs: 1500,
};

export const BrewBuddyAdminPanel: React.FC = () => {
  const [days, setDays] = useState<number>(30);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [report, setReport] = useState<BuddyRoiReportDTO | null>(null);
  const [products, setProducts] = useState<SimpleProduct[]>([]);
  const [baseConfig, setBaseConfig] = useState<{
    isPaused: boolean;
    flatDeliveryFee: number;
    couponsEnabled: boolean;
    cafePhone: string | null;
  }>({
    isPaused: false,
    flatDeliveryFee: 0,
    couponsEnabled: true,
    cafePhone: null,
  });
  const [buddyConfig, setBuddyConfig] = useState<BuddyRemoteConfigDTO>(DEFAULT_REMOTE_CONFIG);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAll = useCallback(async (selectedDays: number) => {
    setLoading(true);
    setMessage(null);
    try {
      const [roi, pubCfg, menu] = await Promise.all([
        adminApi.getBuddyRoiReport(selectedDays),
        api.getPublicConfig(),
        api.getMenu(),
      ]);
      setReport(roi);
      setBaseConfig({
        isPaused: Boolean(pubCfg.isPaused),
        flatDeliveryFee: Number(pubCfg.flatDeliveryFee ?? 0),
        couponsEnabled: pubCfg.couponsEnabled ?? true,
        cafePhone: pubCfg.cafePhone ?? null,
      });
      if (pubCfg.buddyConfig) {
        setBuddyConfig({
          enabled: pubCfg.buddyConfig.enabled ?? true,
          spotlightProductIds: pubCfg.buddyConfig.spotlightProductIds ?? [],
          mostDemandingProductIds: pubCfg.buddyConfig.mostDemandingProductIds ?? [],
          upsellThresholdRs: pubCfg.buddyConfig.upsellThresholdRs ?? 1500,
        });
      }
      const flatProducts: SimpleProduct[] = (menu.categories ?? []).flatMap((cat: any) =>
        (cat.products ?? []).map((p: any) => ({
          id: p.id,
          name: p.name,
          categoryName: cat.name,
        }))
      );
      setProducts(flatProducts);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to load Brew Buddy data' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(days);
  }, [days, loadAll]);

  const toggleProductId = (
    field: 'spotlightProductIds' | 'mostDemandingProductIds',
    productId: string
  ) => {
    setBuddyConfig((prev) => {
      const list = prev[field];
      const exists = list.includes(productId);
      return {
        ...prev,
        [field]: exists ? list.filter((id) => id !== productId) : [...list, productId],
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await adminApi.updateWebsiteConfig({
        ...baseConfig,
        buddyConfig,
      });
      setMessage({
        type: 'success',
        text: 'Brew Buddy sales controls saved! Changes will sync to the website automatically.',
      });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to save Brew Buddy settings' });
    } finally {
      setSaving(false);
    }
  };

  const showcaseSummary = useMemo(() => {
    if (!report) return '';
    return [
      `Brew Buddy ROI Report (Last ${report.days} Days)`,
      `- Buddy-Driven Revenue: Rs. ${report.buddyRevenue.toLocaleString('en-PK')} (${report.buddyItemsSold} items)`,
      `- Direct Menu Revenue: Rs. ${report.directRevenue.toLocaleString('en-PK')} (${report.directItemsSold} items)`,
      `- Orders Assisted by Buddy: ${report.buddyOrdersCount} (${report.buddyOrderSharePct}% of online orders)`,
      `- Average Order Value: Rs. ${report.buddyOrderAov.toLocaleString('en-PK')} (Buddy) vs Rs. ${report.directOrderAov.toLocaleString('en-PK')} (Direct) | Lift: ${report.aovLiftPct >= 0 ? '+' : ''}${report.aovLiftPct}%`,
      report.topBuddyItems.length > 0
        ? `- Top Buddy Seller: ${report.topBuddyItems[0].productName} (${report.topBuddyItems[0].quantitySold} sold, Rs. ${report.topBuddyItems[0].revenue.toLocaleString('en-PK')})`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [report]);

  const handleCopyReport = async () => {
    if (!showcaseSummary || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(showcaseSummary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Timeframe */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-cafe-black flex items-center gap-2">
            <Bot size={18} />
            <span>Brew Buddy Sales Control &amp; ROI Report</span>
          </h3>
          <p className="text-xs text-cafe-grey mt-0.5">
            Track revenue generated directly by Brew Buddy vs direct orders, and choose which items Buddy pushes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold text-cafe-black"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
          <button
            type="button"
            onClick={handleCopyReport}
            disabled={!report}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Copy size={13} />
            <span>{copied ? 'Copied!' : 'Copy Showcase Summary'}</span>
          </button>
          <button
            type="button"
            onClick={() => loadAll(days)}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            message.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* ROI KPI Cards */}
      {report && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <span className="absolute -top-2.5 right-3 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white ring-2 ring-white shadow-sm">
              BUDDY
            </span>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Buddy-Driven Revenue
            </p>
            <p className="text-2xl font-black text-emerald-950 mt-1">
              Rs. {report.buddyRevenue.toLocaleString('en-PK')}
            </p>
            <p className="text-xs text-emerald-800 mt-1">
              {report.buddyItemsSold} items added via Buddy
            </p>
          </div>

          <div className="rounded-2xl border border-cafe-border bg-cafe-surface p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey">
              Direct Menu Revenue
            </p>
            <p className="text-2xl font-black text-cafe-black mt-1">
              Rs. {report.directRevenue.toLocaleString('en-PK')}
            </p>
            <p className="text-xs text-cafe-grey mt-1">
              {report.directItemsSold} items added directly
            </p>
          </div>

          <div className="rounded-2xl border border-cafe-border bg-cafe-surface p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey">
              Buddy Order Share
            </p>
            <p className="text-2xl font-black text-cafe-black mt-1">
              {report.buddyOrderSharePct}%
            </p>
            <p className="text-xs text-cafe-grey mt-1">
              {report.buddyOrdersCount} Buddy vs {report.directOrdersCount} Direct orders
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1">
              <TrendingUp size={12} />
              <span>AOV Lift (Buddy vs Direct)</span>
            </p>
            <p className="text-2xl font-black text-amber-950 mt-1">
              {report.aovLiftPct >= 0 ? `+${report.aovLiftPct}%` : `${report.aovLiftPct}%`}
            </p>
            <p className="text-xs text-amber-900 mt-1">
              Rs. {report.buddyOrderAov.toLocaleString('en-PK')} vs Rs.{' '}
              {report.directOrderAov.toLocaleString('en-PK')}
            </p>
          </div>
        </div>
      )}

      {/* Top Items Sold by Buddy */}
      {report && (
        <div className="rounded-2xl border border-cafe-border bg-cafe-surface p-4">
          <h4 className="text-sm font-black text-cafe-black mb-3">
            Top Items Sold by Brew Buddy
          </h4>
          {report.topBuddyItems.length === 0 ? (
            <p className="text-xs text-cafe-grey py-3">
              No Buddy-attributed items recorded in the selected timeframe yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-cafe-border text-cafe-grey uppercase text-[11px]">
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 px-3 text-right">Qty Sold</th>
                    <th className="py-2 pl-3 text-right">Buddy Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {report.topBuddyItems.map((item) => (
                    <tr key={item.productId} className="border-b border-cafe-border/50 last:border-0">
                      <td className="py-2 pr-3 font-bold text-cafe-black">
                        <span className="inline-flex items-center gap-2">
                          <span>{item.productName}</span>
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white ring-1 ring-white shadow-sm">
                            BUDDY
                          </span>
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right text-cafe-black">{item.quantitySold}</td>
                      <td className="py-2 pl-3 text-right font-bold text-emerald-700">
                        Rs. {item.revenue.toLocaleString('en-PK')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Owner Controls */}
      <div className="rounded-2xl border border-cafe-border bg-cafe-surface p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-black text-cafe-black">Owner Sales Controls</h4>
            <p className="text-xs text-cafe-grey">
              Toggle Brew Buddy on/off and pick which products Buddy spotlights or marks as Most Demanding.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-cafe-black cursor-pointer">
            <input
              type="checkbox"
              checked={buddyConfig.enabled}
              onChange={(e) =>
                setBuddyConfig((prev) => ({ ...prev, enabled: e.target.checked }))
              }
              className="h-4 w-4 accent-cafe-black"
            />
            <span>Brew Buddy Enabled on Website</span>
          </label>
        </div>

        <div className="max-w-xs">
          <label className="block text-xs font-bold text-cafe-black mb-1">
            Upsell Nudge Threshold (Rs.)
          </label>
          <input
            type="number"
            min={0}
            value={buddyConfig.upsellThresholdRs}
            onChange={(e) =>
              setBuddyConfig((prev) => ({
                ...prev,
                upsellThresholdRs: Math.max(0, Number(e.target.value) || 0),
              }))
            }
            className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-white text-xs font-bold text-cafe-black"
          />
        </div>

        {/* Spotlight Items Picker */}
        <div>
          <p className="text-xs font-bold text-cafe-black flex items-center gap-1.5 mb-2">
            <Sparkles size={13} />
            <span>Push / Spotlight Items ({buddyConfig.spotlightProductIds.length} selected)</span>
          </p>
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-cafe-border bg-white">
            {products.map((p) => {
              const active = buddyConfig.spotlightProductIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleProductId('spotlightProductIds', p.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                      : 'bg-cafe-surface text-cafe-black border-cafe-border hover:bg-cafe-hover'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Most Demanding Items Picker */}
        <div>
          <p className="text-xs font-bold text-cafe-black flex items-center gap-1.5 mb-2">
            <Flame size={13} />
            <span>Most Demanding Items ({buddyConfig.mostDemandingProductIds.length} selected)</span>
          </p>
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-cafe-border bg-white">
            {products.map((p) => {
              const active = buddyConfig.mostDemandingProductIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleProductId('mostDemandingProductIds', p.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-cafe-surface text-cafe-black border-cafe-border hover:bg-cafe-hover'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="h-10 px-5 rounded-xl bg-cafe-black hover:opacity-90 text-xs font-bold text-cafe-bg flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save size={14} />
            <span>{saving ? 'Saving...' : 'Save Brew Buddy Controls'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

