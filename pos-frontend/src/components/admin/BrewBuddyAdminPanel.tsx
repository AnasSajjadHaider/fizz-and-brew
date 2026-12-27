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
  Search,
  BadgePercent,
  Clock,
  Truck,
} from 'lucide-react';
import { api } from '../../services/api';
import {
  adminApi,
  type BuddyRemoteConfigDTO,
  type BuddyRoiReportDTO,
  type BuddyTonePreset,
} from '../../services/adminApi';

interface SimpleProduct {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
}

interface SimpleCategory {
  id: string;
  name: string;
}

type ProductListField =
  | 'highMarginProductIds'
  | 'clearanceProductIds'
  | 'spotlightProductIds'
  | 'mostDemandingProductIds';

const DEFAULT_REMOTE_CONFIG: BuddyRemoteConfigDTO = {
  enabled: true,
  spotlightProductIds: [],
  mostDemandingProductIds: [],
  upsellThresholdRs: 1500,
  freeDeliveryThresholdRs: 0,
  highMarginProductIds: [],
  clearanceProductIds: [],
  clearanceBadgeText: 'Fresh Batch',
  tonePreset: 'FRIENDLY',
  maxNudgesPerSession: 6,
};

const TONE_PRESET_OPTIONS: Array<{ value: BuddyTonePreset; label: string }> = [
  { value: 'FRIENDLY', label: 'Friendly Barista (Warm & helpful)' },
  { value: 'CONCISE', label: 'Concise & Direct (Short, fast picks)' },
  { value: 'PLAYFUL', label: 'Playful & Energetic (Fun cafe vibe)' },
  { value: 'PREMIUM', label: 'Premium Host (Curated & refined)' },
];

interface ProductPickerSectionProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  selectedIds: string[];
  products: SimpleProduct[];
  activeClassName: string;
  onToggle: (productId: string) => void;
}

const ProductPickerSection: React.FC<ProductPickerSectionProps> = ({
  title,
  subtitle,
  icon,
  selectedIds,
  products,
  activeClassName,
  onToggle,
}) => (
  <div>
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
      <p className="text-xs font-bold text-cafe-black flex items-center gap-1.5">
        {icon}
        <span>
          {title} ({selectedIds.length} selected)
        </span>
      </p>
      {subtitle && <span className="text-[11px] text-cafe-grey">{subtitle}</span>}
    </div>
    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-cafe-border bg-white">
      {products.length === 0 ? (
        <span className="text-xs text-cafe-grey px-1 py-1">No products match the current filter.</span>
      ) : (
        products.map((p) => {
          const active = selectedIds.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onToggle(p.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                active
                  ? activeClassName
                  : 'bg-cafe-surface text-cafe-black border-cafe-border hover:bg-cafe-hover'
              }`}
            >
              {p.name}
            </button>
          );
        })
      )}
    </div>
  </div>
);

export const BrewBuddyAdminPanel: React.FC = () => {
  const [days, setDays] = useState<number>(30);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [report, setReport] = useState<BuddyRoiReportDTO | null>(null);
  const [products, setProducts] = useState<SimpleProduct[]>([]);
  const [categories, setCategories] = useState<SimpleCategory[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategoryId, setPickerCategoryId] = useState<string>('ALL');
  const [flatDeliveryFee, setFlatDeliveryFee] = useState<number>(0);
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
      setFlatDeliveryFee(Number(pubCfg.flatDeliveryFee ?? 0));
      const remoteCfg = pubCfg.buddyConfig as Partial<BuddyRemoteConfigDTO> | null | undefined;
      if (remoteCfg) {
        setBuddyConfig({
          enabled: remoteCfg.enabled ?? true,
          spotlightProductIds: remoteCfg.spotlightProductIds ?? [],
          mostDemandingProductIds: remoteCfg.mostDemandingProductIds ?? [],
          upsellThresholdRs: remoteCfg.upsellThresholdRs ?? 1500,
          freeDeliveryThresholdRs: remoteCfg.freeDeliveryThresholdRs ?? 0,
          highMarginProductIds: remoteCfg.highMarginProductIds ?? [],
          clearanceProductIds: remoteCfg.clearanceProductIds ?? [],
          clearanceBadgeText: remoteCfg.clearanceBadgeText ?? 'Fresh Batch',
          tonePreset: remoteCfg.tonePreset ?? 'FRIENDLY',
          maxNudgesPerSession: remoteCfg.maxNudgesPerSession ?? 6,
        });
      }
      const cats: SimpleCategory[] = (menu.categories ?? []).map((cat: any) => ({
        id: cat.id,
        name: cat.name,
      }));
      const flatProducts: SimpleProduct[] = (menu.categories ?? []).flatMap((cat: any) =>
        (cat.products ?? []).map((p: any) => ({
          id: p.id,
          name: p.name,
          categoryId: cat.id,
          categoryName: cat.name,
        }))
      );
      setCategories(cats);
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

  const filteredProducts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (pickerCategoryId !== 'ALL' && p.categoryId !== pickerCategoryId) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.categoryName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, pickerSearch, pickerCategoryId]);

  const toggleProductId = (field: ProductListField, productId: string) => {
    setBuddyConfig((prev) => {
      const list = prev[field] ?? [];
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
      // Fetch latest WebsiteConfig right before saving so we never overwrite unrelated settings
      const latestCfg = await api.getPublicConfig();
      setFlatDeliveryFee(Number(latestCfg.flatDeliveryFee ?? 0));

      const normalizedBuddyConfig: BuddyRemoteConfigDTO = {
        ...buddyConfig,
        upsellThresholdRs: Math.max(0, Number(buddyConfig.upsellThresholdRs) || 0),
        freeDeliveryThresholdRs: Math.max(0, Number(buddyConfig.freeDeliveryThresholdRs) || 0),
        clearanceBadgeText: (buddyConfig.clearanceBadgeText ?? '').trim().slice(0, 40) || 'Fresh Batch',
        maxNudgesPerSession: Math.min(20, Math.max(1, Math.round(Number(buddyConfig.maxNudgesPerSession) || 6))),
      };

      await adminApi.updateWebsiteConfig({
        isPaused: Boolean(latestCfg.isPaused),
        flatDeliveryFee: Number(latestCfg.flatDeliveryFee ?? 0),
        couponsEnabled: latestCfg.couponsEnabled ?? true,
        cafePhone: latestCfg.cafePhone ?? null,
        buddyConfig: normalizedBuddyConfig,
      });
      setBuddyConfig(normalizedBuddyConfig);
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
              {typeof report.draftOrdersCount === 'number' && report.draftOrdersCount > 0
                ? ` (${report.draftOrdersCount} draft excluded)`
                : ''}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-cafe-black flex items-center gap-1.5 mb-1">
              <Truck size={13} />
              <span>Free Delivery Above (Rs.)</span>
            </label>
            <input
              type="number"
              min={0}
              value={buddyConfig.freeDeliveryThresholdRs ?? 0}
              onChange={(e) =>
                setBuddyConfig((prev) => ({
                  ...prev,
                  freeDeliveryThresholdRs: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-white text-xs font-bold text-cafe-black"
            />
            <p className="text-[11px] text-cafe-grey mt-1">
              Set 0 to disable. When &gt; 0, delivery orders reaching this subtotal waive the Rs.{' '}
              {flatDeliveryFee.toLocaleString('en-PK')} flat delivery fee.
            </p>
          </div>

          <div>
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
            <p className="text-[11px] text-cafe-grey mt-1">
              Cart value target for Buddy gap-fill nudges when Free Delivery is 0.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-cafe-black mb-1">
              Tone Preset
            </label>
            <select
              value={buddyConfig.tonePreset ?? 'FRIENDLY'}
              onChange={(e) =>
                setBuddyConfig((prev) => ({
                  ...prev,
                  tonePreset: e.target.value as BuddyTonePreset,
                }))
              }
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-white text-xs font-bold text-cafe-black"
            >
              {TONE_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-cafe-black mb-1">
              Clearance Badge Text
            </label>
            <input
              type="text"
              maxLength={40}
              value={buddyConfig.clearanceBadgeText ?? 'Fresh Batch'}
              onChange={(e) =>
                setBuddyConfig((prev) => ({
                  ...prev,
                  clearanceBadgeText: e.target.value,
                }))
              }
              placeholder="Fresh Batch"
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-white text-xs font-bold text-cafe-black"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-cafe-black mb-1">
              Max Nudges Per Session
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={buddyConfig.maxNudgesPerSession ?? 6}
              onChange={(e) =>
                setBuddyConfig((prev) => ({
                  ...prev,
                  maxNudgesPerSession: Math.min(20, Math.max(1, Number(e.target.value) || 6)),
                }))
              }
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-white text-xs font-bold text-cafe-black"
            />
          </div>
        </div>

        {/* Shared Search & Category Filter for Product Pickers */}
        <div className="pt-2 border-t border-cafe-border/70 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Search products for pickers..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-cafe-border bg-white text-xs font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
            />
          </div>
          <select
            value={pickerCategoryId}
            onChange={(e) => setPickerCategoryId(e.target.value)}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-white text-xs font-bold text-cafe-black"
          >
            <option value="ALL">All Categories ({products.length})</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <ProductPickerSection
          title="High-Margin Push"
          subtitle="Prioritized first in Buddy recommendations"
          icon={<BadgePercent size={13} className="text-emerald-700" />}
          selectedIds={buddyConfig.highMarginProductIds ?? []}
          products={filteredProducts}
          activeClassName="bg-emerald-700 text-white border-emerald-700"
          onToggle={(id) => toggleProductId('highMarginProductIds', id)}
        />

        <ProductPickerSection
          title="Clearance Push"
          subtitle={`Shown with "${(buddyConfig.clearanceBadgeText ?? '').trim() || 'Fresh Batch'}" badge`}
          icon={<Clock size={13} className="text-rose-700" />}
          selectedIds={buddyConfig.clearanceProductIds ?? []}
          products={filteredProducts}
          activeClassName="bg-rose-600 text-white border-rose-600"
          onToggle={(id) => toggleProductId('clearanceProductIds', id)}
        />

        <ProductPickerSection
          title="Push / Spotlight Items"
          icon={<Sparkles size={13} />}
          selectedIds={buddyConfig.spotlightProductIds}
          products={filteredProducts}
          activeClassName="bg-cafe-black text-cafe-bg border-cafe-black"
          onToggle={(id) => toggleProductId('spotlightProductIds', id)}
        />

        <ProductPickerSection
          title="Most Demanding Items"
          icon={<Flame size={13} />}
          selectedIds={buddyConfig.mostDemandingProductIds}
          products={filteredProducts}
          activeClassName="bg-amber-600 text-white border-amber-600"
          onToggle={(id) => toggleProductId('mostDemandingProductIds', id)}
        />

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

