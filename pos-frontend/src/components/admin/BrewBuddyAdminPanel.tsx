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
  Ban,
  Coffee,
  CupSoda,
  Filter,
  Users,
  ShoppingBag,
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
  | 'mostDemandingProductIds'
  | 'excludedProductIds'
  | 'groupDrinkProductIds'
  | 'groupTreatProductIds'
  | 'upsellProductIds'
  | 'ambientImageProductIds';

type NestedMapField = 'moodProductIds' | 'filterProductIds' | 'timeSlotProductIds';

type ControlTab = 'trending' | 'exclusions' | 'moods' | 'filters' | 'combos' | 'bubble';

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
  excludedCategoryIds: [],
  excludedProductIds: [],
  mixAutoBestsellersInTrending: false,
  moodProductIds: { coffee: [], fizz: [], sweet: [], savory: [] },
  filterProductIds: { under500: [], notTooSweet: [], caffeineFree: [] },
  timeSlotProductIds: { morning: [], afternoon: [], evening: [], latenight: [] },
  groupDrinkProductIds: [],
  groupTreatProductIds: [],
  groupPlanCounts: {
    solo: { drinks: 1, treats: 1 },
    duo: { drinks: 2, treats: 1 },
    squad: { drinks: 4, treats: 2 },
    party: { drinks: 6, treats: 2 },
  },
  upsellProductIds: [],
  ambientMessages: [],
  showAmbientProductImages: true,
  ambientImageProductIds: [],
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
  const [controlTab, setControlTab] = useState<ControlTab>('trending');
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
          excludedCategoryIds: remoteCfg.excludedCategoryIds ?? [],
          excludedProductIds: remoteCfg.excludedProductIds ?? [],
          mixAutoBestsellersInTrending: remoteCfg.mixAutoBestsellersInTrending ?? false,
          moodProductIds: {
            coffee: remoteCfg.moodProductIds?.coffee ?? [],
            fizz: remoteCfg.moodProductIds?.fizz ?? [],
            sweet: remoteCfg.moodProductIds?.sweet ?? [],
            savory: remoteCfg.moodProductIds?.savory ?? [],
          },
          filterProductIds: {
            under500: remoteCfg.filterProductIds?.under500 ?? [],
            notTooSweet: remoteCfg.filterProductIds?.notTooSweet ?? [],
            caffeineFree: remoteCfg.filterProductIds?.caffeineFree ?? [],
          },
          timeSlotProductIds: {
            morning: remoteCfg.timeSlotProductIds?.morning ?? [],
            afternoon: remoteCfg.timeSlotProductIds?.afternoon ?? [],
            evening: remoteCfg.timeSlotProductIds?.evening ?? [],
            latenight: remoteCfg.timeSlotProductIds?.latenight ?? [],
          },
          groupDrinkProductIds: remoteCfg.groupDrinkProductIds ?? [],
          groupTreatProductIds: remoteCfg.groupTreatProductIds ?? [],
          groupPlanCounts: {
            solo: {
              drinks: remoteCfg.groupPlanCounts?.solo?.drinks ?? 1,
              treats: remoteCfg.groupPlanCounts?.solo?.treats ?? 1,
            },
            duo: {
              drinks: remoteCfg.groupPlanCounts?.duo?.drinks ?? 2,
              treats: remoteCfg.groupPlanCounts?.duo?.treats ?? 1,
            },
            squad: {
              drinks: remoteCfg.groupPlanCounts?.squad?.drinks ?? 4,
              treats: remoteCfg.groupPlanCounts?.squad?.treats ?? 2,
            },
            party: {
              drinks: remoteCfg.groupPlanCounts?.party?.drinks ?? 6,
              treats: remoteCfg.groupPlanCounts?.party?.treats ?? 2,
            },
          },
          upsellProductIds: remoteCfg.upsellProductIds ?? [],
          ambientMessages: remoteCfg.ambientMessages ?? [],
          showAmbientProductImages: remoteCfg.showAmbientProductImages ?? true,
          ambientImageProductIds: remoteCfg.ambientImageProductIds ?? [],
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

  const updateGroupCount = (
    tier: 'solo' | 'duo' | 'squad' | 'party',
    kind: 'drinks' | 'treats',
    value: number
  ) => {
    const clamped = Math.max(0, Math.min(tier === 'party' ? 20 : 12, Math.round(value) || 0));
    setBuddyConfig((prev) => ({
      ...prev,
      groupPlanCounts: {
        ...prev.groupPlanCounts,
        [tier]: {
          ...prev.groupPlanCounts?.[tier],
          [kind]: clamped,
        },
      },
    }));
  };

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

  const toggleExcludedCategoryId = (categoryId: string) => {
    setBuddyConfig((prev) => {
      const list = prev.excludedCategoryIds ?? [];
      const exists = list.includes(categoryId);
      return {
        ...prev,
        excludedCategoryIds: exists ? list.filter((id) => id !== categoryId) : [...list, categoryId],
      };
    });
  };

  const toggleNestedProductId = (mapField: NestedMapField, key: string, productId: string) => {
    setBuddyConfig((prev) => {
      const currentMap = (prev[mapField] ?? {}) as Record<string, string[] | undefined>;
      const list = currentMap[key] ?? [];
      const exists = list.includes(productId);
      return {
        ...prev,
        [mapField]: {
          ...currentMap,
          [key]: exists ? list.filter((id) => id !== productId) : [...list, productId],
        },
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
        ambientMessages: (buddyConfig.ambientMessages ?? [])
          .map((m) => m.trim().slice(0, 80))
          .filter((m) => m.length > 0)
          .slice(0, 30),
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

        {/* Control Section Tabs */}
        <div className="pt-2 border-t border-cafe-border/70 flex flex-wrap gap-1.5">
          {[
            { id: 'trending' as ControlTab, label: 'Trending & Spotlight' },
            { id: 'exclusions' as ControlTab, label: `Exclusions (${(buddyConfig.excludedCategoryIds?.length ?? 0) + (buddyConfig.excludedProductIds?.length ?? 0)})` },
            { id: 'moods' as ControlTab, label: 'Mood Buttons (Fizz/Coffee/Sweet/Savory)' },
            { id: 'filters' as ControlTab, label: 'Quick Filters (Under 500 / Dietary)' },
            { id: 'combos' as ControlTab, label: 'Group Combos, Upsells & Time' },
            { id: 'bubble' as ControlTab, label: 'Floating Bubble & Images' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setControlTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                controlTab === tab.id
                  ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                  : 'bg-white text-cafe-black border-cafe-border hover:bg-cafe-hover'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Shared Search & Category Filter for Product Pickers */}
        <div className="flex flex-wrap items-center gap-2">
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

        {controlTab === 'trending' && (
          <div className="space-y-4">
            <ProductPickerSection
              title="High-Margin Push"
              subtitle="Prioritized first in Buddy Spotlight"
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
              subtitle="Shown as Barista's Pick when High-Margin/Clearance are empty"
              icon={<Sparkles size={13} />}
              selectedIds={buddyConfig.spotlightProductIds}
              products={filteredProducts}
              activeClassName="bg-cafe-black text-cafe-bg border-cafe-black"
              onToggle={(id) => toggleProductId('spotlightProductIds', id)}
            />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-cafe-grey">
                  When items are selected below, Buddy shows ONLY these in Trending unless auto-mixing is enabled.
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-cafe-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(buddyConfig.mixAutoBestsellersInTrending)}
                    onChange={(e) =>
                      setBuddyConfig((prev) => ({
                        ...prev,
                        mixAutoBestsellersInTrending: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-cafe-black"
                  />
                  <span>Also mix auto-bestsellers into Trending</span>
                </label>
              </div>
              <ProductPickerSection
                title="Most Demanding / Trending Items"
                icon={<Flame size={13} />}
                selectedIds={buddyConfig.mostDemandingProductIds}
                products={filteredProducts}
                activeClassName="bg-amber-600 text-white border-amber-600"
                onToggle={(id) => toggleProductId('mostDemandingProductIds', id)}
              />
            </div>
          </div>
        )}

        {controlTab === 'exclusions' && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold text-cafe-black flex items-center gap-1.5 mb-2">
                <Ban size={13} className="text-red-600" />
                <span>Excluded Categories ({buddyConfig.excludedCategoryIds?.length ?? 0} selected)</span>
              </p>
              <p className="text-[11px] text-cafe-grey mb-2">
                Buddy will NEVER recommend any item from these categories (e.g., Add-ons, Water, Extras) anywhere on the website.
              </p>
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-cafe-border bg-white">
                {categories.map((cat) => {
                  const active = (buddyConfig.excludedCategoryIds ?? []).includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleExcludedCategoryId(cat.id)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-cafe-surface text-cafe-black border-cafe-border hover:bg-cafe-hover'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <ProductPickerSection
              title="Excluded Individual Products"
              subtitle="Never recommended by Buddy (e.g., Mineral Water Bottle)"
              icon={<Ban size={13} className="text-red-600" />}
              selectedIds={buddyConfig.excludedProductIds ?? []}
              products={filteredProducts}
              activeClassName="bg-red-600 text-white border-red-600"
              onToggle={(id) => toggleProductId('excludedProductIds', id)}
            />
          </div>
        )}

        {controlTab === 'moods' && (
          <div className="space-y-4">
            <ProductPickerSection
              title="Coffee Mood Picks"
              subtitle="Leave empty for smart coffee fallback"
              icon={<Coffee size={13} className="text-amber-800" />}
              selectedIds={buddyConfig.moodProductIds?.coffee ?? []}
              products={filteredProducts}
              activeClassName="bg-amber-800 text-white border-amber-800"
              onToggle={(id) => toggleNestedProductId('moodProductIds', 'coffee', id)}
            />
            <ProductPickerSection
              title="Fizz Mood Picks (Sodas & Mocktails)"
              subtitle="Coffee/iced lattes are automatically blocked here"
              icon={<CupSoda size={13} className="text-sky-700" />}
              selectedIds={buddyConfig.moodProductIds?.fizz ?? []}
              products={filteredProducts}
              activeClassName="bg-sky-700 text-white border-sky-700"
              onToggle={(id) => toggleNestedProductId('moodProductIds', 'fizz', id)}
            />
            <ProductPickerSection
              title="Sweet Mood Picks"
              subtitle="Leave empty for smart dessert fallback"
              icon={<Sparkles size={13} className="text-pink-700" />}
              selectedIds={buddyConfig.moodProductIds?.sweet ?? []}
              products={filteredProducts}
              activeClassName="bg-pink-600 text-white border-pink-600"
              onToggle={(id) => toggleNestedProductId('moodProductIds', 'sweet', id)}
            />
            <ProductPickerSection
              title="Savory Mood Picks"
              subtitle="Leave empty for smart savory fallback"
              icon={<Flame size={13} className="text-orange-700" />}
              selectedIds={buddyConfig.moodProductIds?.savory ?? []}
              products={filteredProducts}
              activeClassName="bg-orange-600 text-white border-orange-600"
              onToggle={(id) => toggleNestedProductId('moodProductIds', 'savory', id)}
            />
          </div>
        )}

        {controlTab === 'filters' && (
          <div className="space-y-4">
            <ProductPickerSection
              title="Under Rs. 500 Picks"
              subtitle="Water bottles & add-ons are excluded by default; pick exact items here for full control"
              icon={<Filter size={13} className="text-emerald-700" />}
              selectedIds={buddyConfig.filterProductIds?.under500 ?? []}
              products={filteredProducts}
              activeClassName="bg-emerald-700 text-white border-emerald-700"
              onToggle={(id) => toggleNestedProductId('filterProductIds', 'under500', id)}
            />
            <ProductPickerSection
              title="Not Too Sweet Picks"
              icon={<Filter size={13} className="text-slate-700" />}
              selectedIds={buddyConfig.filterProductIds?.notTooSweet ?? []}
              products={filteredProducts}
              activeClassName="bg-slate-800 text-white border-slate-800"
              onToggle={(id) => toggleNestedProductId('filterProductIds', 'notTooSweet', id)}
            />
            <ProductPickerSection
              title="Caffeine-Free Picks"
              icon={<Filter size={13} className="text-indigo-700" />}
              selectedIds={buddyConfig.filterProductIds?.caffeineFree ?? []}
              products={filteredProducts}
              activeClassName="bg-indigo-700 text-white border-indigo-700"
              onToggle={(id) => toggleNestedProductId('filterProductIds', 'caffeineFree', id)}
            />
          </div>
        )}

        {controlTab === 'combos' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-cafe-border bg-white p-3 space-y-2.5">
              <p className="text-xs font-bold text-cafe-black flex items-center gap-1.5">
                <Users size={13} className="text-pink-700" />
                <span>Item Counts per Group Size (Drinks &amp; Treats)</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(
                  [
                    { key: 'solo', label: '1 Person (Solo)', defD: 1, defT: 1 },
                    { key: 'duo', label: '2 People (Duo)', defD: 2, defT: 1 },
                    { key: 'squad', label: '3–4 People (Squad)', defD: 4, defT: 2 },
                    { key: 'party', label: '5+ People (Group)', defD: 6, defT: 2 },
                  ] as const
                ).map((tier) => (
                  <div
                    key={tier.key}
                    className="rounded-xl border border-cafe-border bg-cafe-surface p-2.5 space-y-1.5"
                  >
                    <p className="text-[11px] font-bold text-cafe-black">{tier.label}</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="block">
                        <span className="text-[10px] font-semibold text-cafe-grey">Drinks</span>
                        <input
                          type="number"
                          min={0}
                          max={tier.key === 'party' ? 20 : 12}
                          value={buddyConfig.groupPlanCounts?.[tier.key]?.drinks ?? tier.defD}
                          onChange={(e) => updateGroupCount(tier.key, 'drinks', Number(e.target.value))}
                          className="w-full h-8 px-2 rounded-lg border border-cafe-border bg-white text-xs font-bold text-cafe-black"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] font-semibold text-cafe-grey">Treats</span>
                        <input
                          type="number"
                          min={0}
                          max={tier.key === 'party' ? 20 : 12}
                          value={buddyConfig.groupPlanCounts?.[tier.key]?.treats ?? tier.defT}
                          onChange={(e) => updateGroupCount(tier.key, 'treats', Number(e.target.value))}
                          className="w-full h-8 px-2 rounded-lg border border-cafe-border bg-white text-xs font-bold text-cafe-black"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <ProductPickerSection
              title="Group Combo Drinks Pool"
              subtitle="Used for 1, 2, and 3+ people recommendations (2 people = 2 drinks)"
              icon={<Users size={13} className="text-pink-700" />}
              selectedIds={buddyConfig.groupDrinkProductIds ?? []}
              products={filteredProducts}
              activeClassName="bg-pink-600 text-white border-pink-600"
              onToggle={(id) => toggleProductId('groupDrinkProductIds', id)}
            />
            <ProductPickerSection
              title="Group Combo Treats Pool"
              subtitle="Cakes, cookies, brownies & snacks paired with group drinks"
              icon={<Users size={13} className="text-purple-700" />}
              selectedIds={buddyConfig.groupTreatProductIds ?? []}
              products={filteredProducts}
              activeClassName="bg-purple-700 text-white border-purple-700"
              onToggle={(id) => toggleProductId('groupTreatProductIds', id)}
            />
            <ProductPickerSection
              title="Cart Upsell / Pairing Picks"
              subtitle="Suggested inside Cart Drawer & Checkout"
              icon={<ShoppingBag size={13} className="text-amber-700" />}
              selectedIds={buddyConfig.upsellProductIds ?? []}
              products={filteredProducts}
              activeClassName="bg-amber-700 text-white border-amber-700"
              onToggle={(id) => toggleProductId('upsellProductIds', id)}
            />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-cafe-border/60">
              <ProductPickerSection
                title="Morning Picks (6 AM – 12 PM)"
                icon={<Clock size={13} />}
                selectedIds={buddyConfig.timeSlotProductIds?.morning ?? []}
                products={filteredProducts}
                activeClassName="bg-cafe-black text-cafe-bg border-cafe-black"
                onToggle={(id) => toggleNestedProductId('timeSlotProductIds', 'morning', id)}
              />
              <ProductPickerSection
                title="Afternoon Picks (12 PM – 5 PM)"
                icon={<Clock size={13} />}
                selectedIds={buddyConfig.timeSlotProductIds?.afternoon ?? []}
                products={filteredProducts}
                activeClassName="bg-cafe-black text-cafe-bg border-cafe-black"
                onToggle={(id) => toggleNestedProductId('timeSlotProductIds', 'afternoon', id)}
              />
              <ProductPickerSection
                title="Evening Picks (5 PM – 10 PM)"
                icon={<Clock size={13} />}
                selectedIds={buddyConfig.timeSlotProductIds?.evening ?? []}
                products={filteredProducts}
                activeClassName="bg-cafe-black text-cafe-bg border-cafe-black"
                onToggle={(id) => toggleNestedProductId('timeSlotProductIds', 'evening', id)}
              />
              <ProductPickerSection
                title="Late-Night Picks (10 PM – 6 AM)"
                icon={<Clock size={13} />}
                selectedIds={buddyConfig.timeSlotProductIds?.latenight ?? []}
                products={filteredProducts}
                activeClassName="bg-cafe-black text-cafe-bg border-cafe-black"
                onToggle={(id) => toggleNestedProductId('timeSlotProductIds', 'latenight', id)}
              />
            </div>
          </div>
        )}

        {controlTab === 'bubble' && (
          <div className="space-y-4">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-cafe-black cursor-pointer">
              <input
                type="checkbox"
                checked={buddyConfig.showAmbientProductImages !== false}
                onChange={(e) =>
                  setBuddyConfig((prev) => ({
                    ...prev,
                    showAmbientProductImages: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-cafe-black"
              />
              <span>Show random product image previews in floating bubble above Buddy</span>
            </label>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-bold text-cafe-black">
                  Floating Bubble Messages (one per line)
                </label>
                <button
                  type="button"
                  onClick={() => setBuddyConfig((prev) => ({ ...prev, ambientMessages: [] }))}
                  className="text-[11px] font-semibold text-cafe-grey hover:text-cafe-black underline cursor-pointer"
                >
                  Reset to defaults
                </button>
              </div>
              <textarea
                rows={4}
                value={(buddyConfig.ambientMessages ?? []).join('\n')}
                onChange={(e) =>
                  setBuddyConfig((prev) => ({
                    ...prev,
                    ambientMessages: e.target.value.split('\n'),
                  }))
                }
                placeholder={'Order Buddy — combos & deals!\nTap me! I\'ll pick your order\ni can save you money'}
                className="w-full p-2.5 rounded-xl border border-cafe-border bg-white text-xs font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
              <p className="text-[11px] text-cafe-grey mt-1">
                Leave empty to use default messages. Each line rotates above Buddy on the website.
              </p>
            </div>

            <ProductPickerSection
              title="Floating Image Preview Products (Optional)"
              subtitle="Leave empty to randomly show all available menu items with images"
              icon={<Sparkles size={13} className="text-pink-700" />}
              selectedIds={buddyConfig.ambientImageProductIds ?? []}
              products={filteredProducts}
              activeClassName="bg-pink-600 text-white border-pink-600"
              onToggle={(id) => toggleProductId('ambientImageProductIds', id)}
            />
          </div>
        )}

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

