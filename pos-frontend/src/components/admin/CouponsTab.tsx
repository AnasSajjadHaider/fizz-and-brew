import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Gift } from 'lucide-react';
import { adminApi, PromotionItem } from '../../services/adminApi';

interface FormState {
  name: string;
  code: string;
  type: 'PERCENTAGE' | 'FIXED_AMOUNT';
  value: string;
  minOrderAmount: string;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  name: '',
  code: '',
  type: 'PERCENTAGE',
  value: '',
  minOrderAmount: '',
  isActive: true,
};

export const CouponsTab: React.FC = () => {
  const [coupons, setCoupons] = useState<PromotionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Loyalty settings
  const [targetOrders, setTargetOrders] = useState('5');
  const [prizeName, setPrizeName] = useState('Free Coffee');
  const [loyaltySaving, setLoyaltySaving] = useState(false);
  const [loyaltySaved, setLoyaltySaved] = useState(false);

  const loadCoupons = async () => {
    try {
      setLoading(true);
      const res = await adminApi.getPromotions();
      setCoupons(res.promotions);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Load failed');
    } finally {
      setLoading(false);
    }
  };

  const loadLoyaltyConfig = async () => {
    try {
      const cfgRes = await adminApi.getLoyaltyConfig();
      setTargetOrders(String(cfgRes.config.targetOrders));
      setPrizeName(cfgRes.config.prizeName);
    } catch (err: any) {
      setError(err.message || 'Load failed');
    }
  };

  useEffect(() => {
    loadCoupons();
    loadLoyaltyConfig();
  }, []);

  const handleSaveLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(targetOrders);
    if (!Number.isInteger(target) || target < 1 || !prizeName.trim()) {
      setError('Enter valid target and prize');
      return;
    }
    try {
      setLoyaltySaving(true);
      setError('');
      await adminApi.updateLoyaltyConfig({
        targetOrders: target,
        prizeName: prizeName.trim(),
      });
      setLoyaltySaved(true);
      setTimeout(() => setLoyaltySaved(false), 1800);
    } catch (err: any) {
      setError(err.message || 'Save failed');
    } finally {
      setLoyaltySaving(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (c: PromotionItem) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      code: c.code || '',
      type: c.type,
      value: String(c.value),
      minOrderAmount: c.minOrderAmount > 0 ? String(c.minOrderAmount) : '',
      isActive: c.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numVal = Number(form.value);
    const numMin = form.minOrderAmount ? Number(form.minOrderAmount) : 0;
    if (!form.name.trim() || !Number.isFinite(numVal) || numVal <= 0) {
      setError('Enter valid name and value');
      return;
    }

    try {
      setSaving(true);
      setError('');
      const payload = {
        name: form.name.trim(),
        code: form.code.trim() || null,
        type: form.type,
        value: numVal,
        minOrderAmount: Number.isFinite(numMin) && numMin >= 0 ? numMin : 0,
        isActive: form.isActive,
      };
      if (editingId) {
        await adminApi.updatePromotion(editingId, payload);
      } else {
        await adminApi.createPromotion(payload);
      }
      setModalOpen(false);
      await loadCoupons();
    } catch (err: any) {
      setError(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (c: PromotionItem) => {
    try {
      await adminApi.updatePromotion(c.id, { isActive: !c.isActive });
      setCoupons((prev) => prev.map((x) => (x.id === c.id ? { ...x, isActive: !c.isActive } : x)));
    } catch (err: any) {
      setError(err.message || 'Toggle failed');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminApi.deletePromotion(id);
      setCoupons((prev) => prev.filter((x) => x.id !== id));
    } catch (err: any) {
      setError(err.message || 'Delete failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black text-cafe-black">Coupons</h2>
        <button
          onClick={openCreate}
          className="h-9 px-4 rounded-lg bg-cafe-black text-cafe-bg text-xs font-bold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
        >
          <Plus size={14} />
          <span>New</span>
        </button>
      </div>

      {error && (
        <div className="px-3 py-2 rounded border border-red-300 bg-red-50 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-cafe-border bg-cafe-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-cafe-grey">Loading...</div>
        ) : coupons.length === 0 ? (
          <div className="p-8 text-center text-xs text-cafe-grey">No coupons</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg text-cafe-grey uppercase text-[11px]">
                <th className="py-2.5 px-4 font-bold">Name</th>
                <th className="py-2.5 px-4 font-bold">Code</th>
                <th className="py-2.5 px-4 font-bold">Discount</th>
                <th className="py-2.5 px-4 font-bold">Min Order</th>
                <th className="py-2.5 px-4 font-bold">Status</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border">
              {coupons.map((c) => (
                <tr key={c.id} className="hover:bg-cafe-bg/60">
                  <td className="py-2.5 px-4 font-bold text-cafe-black">{c.name}</td>
                  <td className="py-2.5 px-4 font-mono text-cafe-grey">{c.code || '—'}</td>
                  <td className="py-2.5 px-4 font-bold text-cafe-black">
                    {c.type === 'PERCENTAGE' ? `${c.value}%` : `Rs. ${c.value}`}
                  </td>
                  <td className="py-2.5 px-4 text-cafe-grey">
                    {c.minOrderAmount > 0 ? `Rs. ${c.minOrderAmount}` : '—'}
                  </td>
                  <td className="py-2.5 px-4">
                    <button
                      onClick={() => handleToggle(c)}
                      className={`h-6 px-2.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                        c.isActive
                          ? 'bg-cafe-black text-cafe-bg'
                          : 'bg-cafe-bg border border-cafe-border text-cafe-grey'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Off'}
                    </button>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => openEdit(c)}
                        className="h-7 px-2.5 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil size={12} />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="h-7 px-2.5 rounded border border-cafe-border bg-cafe-bg hover:bg-red-50 hover:text-red-600 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Loyalty Settings */}
      <div className="pt-4 border-t border-cafe-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gift size={16} className="text-cafe-black" />
            <h2 className="text-lg font-black text-cafe-black">Loyalty</h2>
          </div>

          <form onSubmit={handleSaveLoyalty} className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-cafe-grey">Target</span>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={targetOrders}
                onChange={(e) => setTargetOrders(e.target.value)}
                className="w-16 h-8 px-2 rounded border border-cafe-border bg-cafe-surface font-bold text-center focus:outline-none focus:ring-1 focus:ring-cafe-black"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-cafe-grey">Prize</span>
              <input
                type="text"
                required
                placeholder="Free Coffee"
                value={prizeName}
                onChange={(e) => setPrizeName(e.target.value)}
                className="w-40 h-8 px-2.5 rounded border border-cafe-border bg-cafe-surface font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
              />
            </div>
            <button
              type="submit"
              disabled={loyaltySaving}
              className="h-8 px-3 rounded bg-cafe-black text-cafe-bg font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {loyaltySaved ? 'Saved' : loyaltySaving ? 'Saving...' : 'Save'}
            </button>
          </form>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-sm rounded-xl border border-cafe-border bg-cafe-surface p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-cafe-black">
                {editingId ? 'Edit Coupon' : 'New Coupon'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-cafe-grey hover:text-cafe-black cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-bold text-cafe-grey mb-1">Name</label>
                <input
                  type="text"
                  required
                  placeholder="Student Offer"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-9 px-3 rounded border border-cafe-border bg-cafe-bg font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-cafe-grey mb-1">Type</label>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded border border-cafe-border bg-cafe-bg">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, type: 'PERCENTAGE' })}
                      className={`h-8 rounded font-bold cursor-pointer ${
                        form.type === 'PERCENTAGE' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey'
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, type: 'FIXED_AMOUNT' })}
                      className={`h-8 rounded font-bold cursor-pointer ${
                        form.type === 'FIXED_AMOUNT' ? 'bg-cafe-black text-cafe-bg' : 'text-cafe-grey'
                      }`}
                    >
                      Flat
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-cafe-grey mb-1">
                    {form.type === 'PERCENTAGE' ? 'Percent' : 'Amount (Rs)'}
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="any"
                    max={form.type === 'PERCENTAGE' ? '100' : undefined}
                    placeholder={form.type === 'PERCENTAGE' ? '10' : '150'}
                    value={form.value}
                    onChange={(e) => setForm({ ...form, value: e.target.value })}
                    className="w-full h-9 px-3 rounded border border-cafe-border bg-cafe-bg font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-cafe-grey mb-1">Code</label>
                  <input
                    type="text"
                    placeholder="Optional"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="w-full h-9 px-3 rounded border border-cafe-border bg-cafe-bg font-mono uppercase focus:outline-none focus:ring-1 focus:ring-cafe-black"
                  />
                </div>
                <div>
                  <label className="block font-bold text-cafe-grey mb-1">Min Order</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Optional"
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                    className="w-full h-9 px-3 rounded border border-cafe-border bg-cafe-bg font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded bg-cafe-black text-cafe-bg text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

