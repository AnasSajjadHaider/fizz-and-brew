import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Copy, Zap, Layers } from 'lucide-react';
import { api } from '../../services/api';

interface InventoryOption {
  id: string;
  name: string;
  type?: 'RAW_MATERIAL' | 'PACKAGING' | 'READY_GOOD';
  unit: string;
  costPerUnit: number;
}

interface RecipeRow {
  ingredientId: string;
  quantityRequired: string;
  skipOnDineIn: boolean;
}

export interface RecipeVariantTarget {
  id: string;
  name: string;
  productName: string;
  price: number;
}

export interface CopyableVariantOption {
  id: string;
  label: string;
}

interface RecipeModalProps {
  isOpen: boolean;
  variant: RecipeVariantTarget | null;
  copyOptions: CopyableVariantOption[];
  onClose: () => void;
  onSaved: () => void;
}

const TYPE_LABEL: Record<string, string> = {
  RAW_MATERIAL: 'Raw',
  PACKAGING: 'Pkg',
  READY_GOOD: 'Ready',
};

export const RecipeModal: React.FC<RecipeModalProps> = ({
  isOpen,
  variant,
  copyOptions,
  onClose,
  onSaved,
}) => {
  const [inventory, setInventory] = useState<InventoryOption[]>([]);
  const [rows, setRows] = useState<RecipeRow[]>([]);
  const [quickReadyId, setQuickReadyId] = useState('');
  const [copySourceId, setCopySourceId] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !variant) return;
    setError('');
    setCopySourceId('');
    setQuickReadyId('');
    setLoading(true);

    Promise.all([api.getInventory(), api.getVariantRecipe(variant.id)])
      .then(([invRes, recRes]) => {
        const invList: InventoryOption[] = invRes.ingredients || [];
        setInventory(invList);
        const readyList = invList.filter((i) => i.type === 'READY_GOOD');
        if (readyList.length > 0) setQuickReadyId(readyList[0].id);

        if (recRes.recipe && recRes.recipe.items.length > 0) {
          setRows(
            recRes.recipe.items.map((item) => ({
              ingredientId: item.ingredientId,
              quantityRequired: String(item.quantityRequired),
              skipOnDineIn: Boolean(item.skipOnDineIn),
            }))
          );
        } else {
          setRows([]);
        }
      })
      .catch((err: any) => {
        setError(err.message || 'Failed to load recipe');
      })
      .finally(() => setLoading(false));
  }, [isOpen, variant]);

  if (!isOpen || !variant) return null;

  const readyGoods = inventory.filter((i) => i.type === 'READY_GOOD');
  const filteredCopyOptions = copyOptions.filter((o) => o.id !== variant.id);
  const showQuickBar = readyGoods.length > 0 || filteredCopyOptions.length > 0;

  const handleCopyFrom = async (sourceVariantId: string) => {
    setCopySourceId(sourceVariantId);
    if (!sourceVariantId) return;
    try {
      const res = await api.getVariantRecipe(sourceVariantId);
      if (res.recipe && res.recipe.items.length > 0) {
        setRows(
          res.recipe.items.map((item) => ({
            ingredientId: item.ingredientId,
            quantityRequired: String(item.quantityRequired),
            skipOnDineIn: Boolean(item.skipOnDineIn),
          }))
        );
        setError('');
      } else {
        setError('Selected item has no recipe to copy.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to copy recipe');
    }
  };

  const handleQuickDirectLink = () => {
    if (!quickReadyId) return;
    setRows([{ ingredientId: quickReadyId, quantityRequired: '1', skipOnDineIn: false }]);
    setError('');
  };

  const handleAddRow = () => {
    if (inventory.length === 0) return;
    const unused = inventory.find((i) => !rows.some((r) => r.ingredientId === i.id)) || inventory[0];
    setRows((prev) => [...prev, { ingredientId: unused.id, quantityRequired: '1', skipOnDineIn: false }]);
  };

  const estimatedCost = rows.reduce((sum, r) => {
    const ing = inventory.find((i) => i.id === r.ingredientId);
    const qty = Number(r.quantityRequired);
    if (!ing || !Number.isFinite(qty) || qty <= 0) return sum;
    return sum + qty * Number(ing.costPerUnit || 0);
  }, 0);

  const hasDineInSkip = rows.some((r) => r.skipOnDineIn);
  const dineInEstimatedCost = rows.reduce((sum, r) => {
    if (r.skipOnDineIn) return sum;
    const ing = inventory.find((i) => i.id === r.ingredientId);
    const qty = Number(r.quantityRequired);
    if (!ing || !Number.isFinite(qty) || qty <= 0) return sum;
    return sum + qty * Number(ing.costPerUnit || 0);
  }, 0);

  const roundedCost = Math.round(estimatedCost * 100) / 100;
  const roundedDineInCost = Math.round(dineInEstimatedCost * 100) / 100;
  const marginPct =
    variant.price > 0 ? Math.round(((variant.price - roundedCost) / variant.price) * 100) : 0;
  const dineInMarginPct =
    variant.price > 0 ? Math.round(((variant.price - roundedDineInCost) / variant.price) * 100) : 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const payloadItems: Array<{ ingredientId: string; quantityRequired: number; skipOnDineIn: boolean }> = [];
    for (const r of rows) {
      const qty = Number(r.quantityRequired);
      if (!r.ingredientId || !Number.isFinite(qty) || qty <= 0) {
        setError('All rows must have a valid quantity greater than 0.');
        return;
      }
      payloadItems.push({ ingredientId: r.ingredientId, quantityRequired: qty, skipOnDineIn: r.skipOnDineIn });
    }

    setSaving(true);
    try {
      await api.upsertVariantRecipe(variant.id, payloadItems);
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save recipe');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-[#D5C8B7] bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#3D2216] bg-[#2B150C] text-[#EAE1D5] flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <Layers size={15} className="text-[#C5A582] shrink-0" />
              <h3 className="font-black text-sm text-white truncate">
                {variant.productName} <span className="font-semibold text-[#C5A582]">({variant.name})</span>
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 font-mono tabular-nums font-bold text-white">
                Price: Rs. {variant.price.toLocaleString()}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 font-mono tabular-nums font-bold text-[#EAE1D5]">
                {hasDineInSkip ? 'Takeaway Cost' : 'Cost'}: Rs. {roundedCost.toLocaleString()}
              </span>
              {hasDineInSkip && (
                <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/30 font-mono tabular-nums font-bold text-sky-100">
                  Dine-In Cost: Rs. {roundedDineInCost.toLocaleString()}
                </span>
              )}
              {rows.length > 0 && (
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono tabular-nums font-bold border ${marginPct >= 50
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                      : marginPct > 0
                        ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                        : 'bg-red-500/20 text-red-200 border-red-400/30'
                    }`}
                >
                  {hasDineInSkip ? 'Takeaway Margin' : 'Margin'}: {marginPct}%
                </span>
              )}
              {rows.length > 0 && hasDineInSkip && (
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono tabular-nums font-bold border ${dineInMarginPct >= 50
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                      : dineInMarginPct > 0
                        ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                        : 'bg-red-500/20 text-red-200 border-red-400/30'
                    }`}
                >
                  Dine-In Margin: {dineInMarginPct}%
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#EAE1D5] hover:text-white cursor-pointer shrink-0 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        {loading ? (
          <div className="py-12 text-center text-xs text-[#6B5A4E]">Loading...</div>
        ) : (
          <form onSubmit={handleSave} className="p-5 space-y-4 text-xs overflow-y-auto flex-1 bg-[#FAF7F2]">
            {/* Optional Quick Actions Bar */}
            {showQuickBar && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl border border-[#E5DDD2] bg-white">
                {readyGoods.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#8C5835] flex items-center gap-1">
                      <Zap size={11} />
                      <span>1:1 Link</span>
                    </span>
                    <div className="flex gap-1.5">
                      <select
                        value={quickReadyId}
                        onChange={(e) => setQuickReadyId(e.target.value)}
                        className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-[#D5C8B7] bg-[#FAF7F2] text-[11px] font-semibold text-[#2B150C] focus:outline-hidden focus:border-[#8C5835]"
                      >
                        {readyGoods.map((rg) => (
                          <option key={rg.id} value={rg.id}>
                            {rg.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleQuickDirectLink}
                        className="h-8 px-3 rounded-lg bg-[#4A2A1A] text-white text-[11px] font-bold cursor-pointer shrink-0 hover:bg-[#2B150C] transition-colors"
                      >
                        Link 1:1
                      </button>
                    </div>
                  </div>
                )}

                {filteredCopyOptions.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#8C5835] flex items-center gap-1">
                      <Copy size={11} />
                      <span>Copy Recipe</span>
                    </span>
                    <select
                      value={copySourceId}
                      onChange={(e) => handleCopyFrom(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-[#D5C8B7] bg-[#FAF7F2] text-[11px] font-semibold text-[#2B150C] focus:outline-hidden focus:border-[#8C5835]"
                    >
                      <option value="">Copy from...</option>
                      {filteredCopyOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Ingredients & Packaging Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-[#6B5A4E] uppercase text-[10px] tracking-widest tabular-nums">
                  Per Sale ({rows.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  disabled={inventory.length === 0}
                  className="h-8 px-3 rounded-lg border border-[#8C5835]/40 bg-white hover:bg-[#4A2A1A] hover:text-white hover:border-[#4A2A1A] text-[#2B150C] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Add Item</span>
                </button>
              </div>

              {rows.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-[#D5C8B7] bg-white text-center text-[#6B5A4E] space-y-1">
                  <div className="font-bold text-[#2B150C]">No items linked</div>
                  <div className="text-[11px]">Add items to track stock.</div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#E5DDD2] bg-white overflow-hidden shadow-2xs">
                  <div className="grid grid-cols-[1fr_82px_44px_64px_64px_34px] gap-2 px-3 py-2 bg-[#F3EDE4] border-b border-[#E5DDD2] text-[10px] font-extrabold uppercase tracking-widest text-[#6B5A4E]">
                    <span>Item</span>
                    <span className="text-right">Qty</span>
                    <span>Unit</span>
                    <span className="text-right">Cost</span>
                    <span className="text-center" title="Skip deduction on Dine-In orders">No Dine-In</span>
                    <span></span>
                  </div>
                  <div className="divide-y divide-[#EFE8DE] max-h-60 overflow-y-auto bg-white">
                    {rows.map((row, idx) => {
                      const selectedIng = inventory.find((i) => i.id === row.ingredientId);
                      const qtyNum = Number(row.quantityRequired);
                      const rowCost =
                        selectedIng && Number.isFinite(qtyNum) && qtyNum > 0
                          ? Math.round(qtyNum * Number(selectedIng.costPerUnit || 0) * 100) / 100
                          : 0;

                      return (
                        <div
                          key={idx}
                          className="grid grid-cols-[1fr_82px_44px_64px_64px_34px] gap-2 items-center px-3 py-2.5"
                        >
                          <select
                            value={row.ingredientId}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, ingredientId: val } : r))
                              );
                            }}
                            className="min-w-0 h-8 px-2.5 rounded-lg border border-[#D5C8B7] bg-[#FAF7F2] font-semibold text-[#2B150C] focus:outline-hidden focus:border-[#8C5835]"
                          >
                            {inventory.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                [{TYPE_LABEL[ing.type || 'RAW_MATERIAL'] || 'Raw'}] {ing.name}
                              </option>
                            ))}
                          </select>

                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={row.quantityRequired}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, quantityRequired: val } : r))
                              );
                            }}
                            className="w-full h-8 px-2.5 rounded-lg border border-[#D5C8B7] bg-[#FAF7F2] font-mono tabular-nums font-bold text-right text-[#2B150C] focus:outline-hidden focus:border-[#8C5835]"
                          />

                          <span className="text-[11px] font-mono font-semibold text-[#6B5A4E]">
                            {selectedIng?.unit || ''}
                          </span>

                          <span className="text-[11px] font-mono tabular-nums font-bold text-right text-[#2B150C]">
                            Rs. {rowCost}
                          </span>

                          <label
                            className="flex items-center justify-center cursor-pointer"
                            title="Skip deduction on Dine-In orders (e.g. takeaway cups/lids)"
                          >
                            <input
                              type="checkbox"
                              checked={row.skipOnDineIn}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, skipOnDineIn: checked } : r))
                                );
                              }}
                              aria-label={`Skip ${selectedIng?.name || 'item'} on Dine-In`}
                              className="w-4 h-4 rounded border-[#D5C8B7] accent-[#8C5835] cursor-pointer"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove row"
                            className="w-8 h-8 rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] text-[#6B5A4E] hover:bg-red-600 hover:text-white hover:border-red-600 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 font-bold">
                {error}
              </p>
            )}

            <div className="flex gap-2.5 pt-3 border-t border-[#E5DDD2]">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-9 rounded-xl border border-[#D5C8B7] bg-white text-[#2B150C] font-bold hover:bg-[#F3EDE4] cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-[2] h-9 rounded-xl bg-[#2B150C] text-[#EAE1D5] font-bold hover:bg-[#4A2A1A] disabled:opacity-40 cursor-pointer transition-colors"
              >
                {saving ? '...' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
