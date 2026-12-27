import React, { useEffect, useState } from 'react';
import { Globe, Save, RefreshCw, CheckCircle2, AlertTriangle, PauseCircle, PlayCircle, Phone, Truck, Tag } from 'lucide-react';
import { api } from '../../services/api';
import { adminApi } from '../../services/adminApi';
import { WebsiteMenuManager } from './WebsiteMenuManager';
import { WebsiteCategoryBanners, WebsiteCarouselsManager } from './WebsiteBannersAndCarousels';
import { BrewBuddyAdminPanel } from './BrewBuddyAdminPanel';

type WebsiteSubTab = 'SETTINGS' | 'MENU' | 'BANNERS' | 'CAROUSELS' | 'BUDDY';

export const WebsiteSettingsPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<WebsiteSubTab>('SETTINGS');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [flatDeliveryFee, setFlatDeliveryFee] = useState('0');
  const [couponsEnabled, setCouponsEnabled] = useState(true);
  const [cafePhone, setCafePhone] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadConfig = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const cfg = await api.getPublicConfig();
      setIsPaused(Boolean(cfg.isPaused));
      setFlatDeliveryFee(String(cfg.flatDeliveryFee ?? 0));
      setCouponsEnabled(cfg.couponsEnabled ?? true);
      setCafePhone(cfg.cafePhone || '');
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to load website configuration' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConfig();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const fee = Number(flatDeliveryFee);
    if (!Number.isFinite(fee) || fee < 0) {
      setMessage({ type: 'error', text: 'Flat delivery fee must be 0 or greater.' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const res = await adminApi.updateWebsiteConfig({
        isPaused,
        flatDeliveryFee: Math.round((fee + Number.EPSILON) * 100) / 100,
        couponsEnabled,
        cafePhone: cafePhone.trim() || null,
      });
      setIsPaused(res.config.isPaused);
      setFlatDeliveryFee(String(res.config.flatDeliveryFee));
      setCouponsEnabled(res.config.couponsEnabled);
      setCafePhone(res.config.cafePhone || '');
      setMessage({ type: 'success', text: 'Website settings saved successfully.' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to save website settings' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black tracking-tight text-cafe-black flex items-center gap-2">
            <Globe size={18} />
            <span>Website Management</span>
          </h2>
          <p className="text-xs text-cafe-grey mt-0.5">
            Manage online ordering settings, website-only product images, category banners, and carousels.
          </p>
        </div>
        {subTab === 'SETTINGS' && (
          <button
            type="button"
            onClick={loadConfig}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'SETTINGS', label: 'Settings' },
            { id: 'MENU', label: 'Menu & Images' },
            { id: 'BANNERS', label: 'Category Banners' },
            { id: 'CAROUSELS', label: 'Carousels' },
            { id: 'BUDDY', label: 'Brew Buddy & ROI' },
          ] as Array<{ id: WebsiteSubTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`relative h-8 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              subTab === tab.id
                ? 'bg-cafe-black text-cafe-bg'
                : 'border border-cafe-border bg-cafe-surface text-cafe-grey hover:bg-cafe-hover hover:text-cafe-black'
            }`}
          >
            {tab.label}
            {tab.id === 'BUDDY' && (
              <span className="absolute -top-2 -right-2 rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white ring-2 ring-white shadow-sm leading-none">
                BUDDY
              </span>
            )}
          </button>
        ))}
      </div>

      {subTab === 'MENU' && <WebsiteMenuManager />}
      {subTab === 'BANNERS' && <WebsiteCategoryBanners />}
      {subTab === 'CAROUSELS' && <WebsiteCarouselsManager />}
      {subTab === 'BUDDY' && <BrewBuddyAdminPanel />}

      {subTab === 'SETTINGS' && (
        <>

      {message && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${message.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
            }`}
        >
          {message.type === 'success' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{message.text}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-xs space-y-4 max-w-2xl"
      >
        {/* Pause Online Orders Toggle */}
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${isPaused ? 'border-amber-300 bg-amber-50/70' : 'border-emerald-200 bg-emerald-50/40'
            }`}
        >
          <div className="flex items-start gap-2.5">
            {isPaused ? (
              <PauseCircle size={18} className="text-amber-700 shrink-0 mt-0.5" />
            ) : (
              <PlayCircle size={18} className="text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-xs font-extrabold text-cafe-black">
                {isPaused ? 'Online Orders Paused' : 'Online Orders Live'}
              </div>
              <p className="text-[11px] text-cafe-grey mt-0.5">
                {isPaused
                  ? 'Customers see a temporary pause notice and cannot place new orders.'
                  : 'Customers can place pickup and delivery orders while a shift is open.'}
              </p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={isPaused}
              onChange={(e) => setIsPaused(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-10 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-600"></div>
          </label>
        </div>

        {/* Flat Delivery Fee */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey flex items-center gap-1.5 mb-1.5">
            <Truck size={12} />
            <span>Flat Delivery Fee (Rs.)</span>
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={flatDeliveryFee}
            onChange={(e) => setFlatDeliveryFee(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-sm font-mono tabular-nums font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
          />
          <p className="text-[11px] text-cafe-grey mt-1">
            Applied to all online delivery orders. Set to 0 for free delivery.
          </p>
        </div>

        {/* Coupons Enabled Toggle */}
        <div className="p-3.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/40 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Tag size={16} className="text-cafe-mocha shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-cafe-black">Enable Promo Coupons on Website</div>
              <p className="text-[11px] text-cafe-grey mt-0.5">
                Allow customers to apply active promo codes during website checkout.
              </p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={couponsEnabled}
              onChange={(e) => setCouponsEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cafe-black"></div>
          </label>
        </div>

        {/* Cafe Phone */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey flex items-center gap-1.5 mb-1.5">
            <Phone size={12} />
            <span>Cafe Contact Phone</span>
          </label>
          <input
            type="text"
            maxLength={30}
            value={cafePhone}
            onChange={(e) => setCafePhone(e.target.value)}
            placeholder="+92 300 1234567"
            className="w-full h-10 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
          />
          <p className="text-[11px] text-cafe-grey mt-1">
            Displayed on the website order tracking page for customer inquiries.
          </p>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving || loading}
            className="h-10 px-5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
          >
            <Save size={14} />
            <span>{saving ? 'Saving...' : 'Save Website Settings'}</span>
          </button>
        </div>
      </form>
        </>
      )}
    </div>
  );
};
