import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, Check, Layers, Sparkles } from 'lucide-react';
import { api } from '../../services/api';

async function authFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('fb_token');
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data as T;
}

interface ModifierItem {
  id: string;
  modifierGroupId: string;
  name: string;
  extraPrice: number;
  ingredientId: string | null;
  ingredientQuantity: number | null;
  ingredient?: { id: string; name: string; unitSymbol: string } | null;
}

interface ModifierGroup {
  id: string;
  name: string;
  isRequired: boolean;
  minSelection: number;
  maxSelection: number;
  categoryIds: string[];
  modifiers: ModifierItem[];
}

interface IngredientOption {
  id: string;
  name: string;
  baseUnit?: { symbol: string };
}

interface CategoryOption {
  id: string;
  name: string;
}

interface ModifiersManagerModalProps {
  categories: CategoryOption[];
  onClose: () => void;
  onUpdated: () => void;
}

export const ModifiersManagerModal: React.FC<ModifiersManagerModalProps> = ({
  categories,
  onClose,
  onUpdated,
}) => {
  const [groups, setGroups] = useState<ModifierGroup[]>([]);
  const [ingredients, setIngredients] = useState<IngredientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [saving, setSaving] = useState(false);

  // Per-group new modifier form state
  const [newMod, setNewMod] = useState<Record<string, { name: string; extraPrice: string; ingredientId: string; ingredientQuantity: string }>>({});
  // Inline edit modifier state
  const [editingModId, setEditingModId] = useState<string | null>(null);
  const [editModData, setEditModData] = useState<{ name: string; extraPrice: string; ingredientId: string; ingredientQuantity: string }>({
    name: '',
    extraPrice: '0',
    ingredientId: '',
    ingredientQuantity: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [mgRes, ingRes] = await Promise.all([
        authFetch<{ modifierGroups: ModifierGroup[] }>('/menu/modifier-groups'),
        api.getInventoryStatus(),
      ]);
      setGroups(mgRes.modifierGroups || []);
      setIngredients(ingRes.ingredients || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load add-ons & toppings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setSaving(true);
    try {
      await authFetch('/menu/modifier-groups', {
        method: 'POST',
        body: JSON.stringify({ name: newGroupName.trim() }),
      });
      setNewGroupName('');
      await loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to create group');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!confirm('Delete this Add-on / Topping group and all its items?')) return;
    setSaving(true);
    try {
      await authFetch(`/menu/modifier-groups/${groupId}`, { method: 'DELETE' });
      await loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to delete group');
    } finally {
      setSaving(false);
    }
  };

  const handleAddModifier = async (groupId: string) => {
    const form = newMod[groupId];
    if (!form?.name?.trim()) return;
    setSaving(true);
    try {
      await authFetch(`/menu/modifier-groups/${groupId}/modifiers`, {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          extraPrice: Number(form.extraPrice || 0),
          ingredientId: form.ingredientId || null,
          ingredientQuantity: form.ingredientId && form.ingredientQuantity ? Number(form.ingredientQuantity) : null,
        }),
      });
      setNewMod((prev) => ({
        ...prev,
        [groupId]: { name: '', extraPrice: '', ingredientId: '', ingredientQuantity: '' },
      }));
      await loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to add item');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditModifier = async (modId: string) => {
    if (!editModData.name.trim()) return;
    setSaving(true);
    try {
      await authFetch(`/menu/modifiers/${modId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editModData.name.trim(),
          extraPrice: Number(editModData.extraPrice || 0),
          ingredientId: editModData.ingredientId || null,
          ingredientQuantity:
            editModData.ingredientId && editModData.ingredientQuantity
              ? Number(editModData.ingredientQuantity)
              : null,
        }),
      });
      setEditingModId(null);
      await loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to update item');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteModifier = async (modId: string) => {
    setSaving(true);
    try {
      await authFetch(`/menu/modifiers/${modId}`, { method: 'DELETE' });
      await loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to delete item');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCategory = async (group: ModifierGroup, categoryId: string) => {
    const exists = group.categoryIds.includes(categoryId);
    const nextCategoryIds = exists
      ? group.categoryIds.filter((id) => id !== categoryId)
      : [...group.categoryIds, categoryId];
    setSaving(true);
    try {
      await authFetch(`/menu/modifier-groups/${group.id}/assign`, {
        method: 'PUT',
        body: JSON.stringify({ categoryIds: nextCategoryIds }),
      });
      await loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to assign categories');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-cafe-surface border border-cafe-border rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-cafe-border">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-cafe-black">Add-ons & Toppings Manager</h2>
              <p className="text-xs text-cafe-grey">
                Manage prices, inventory deduction ingredients, and category assignments
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-cafe-grey hover:text-cafe-black hover:bg-cafe-bg transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {/* Create New Group */}
          <form onSubmit={handleCreateGroup} className="flex gap-2">
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="New group name (e.g. Coffee Add-ons, Extra Toppings)..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-cafe-border bg-cafe-bg text-sm text-cafe-black focus:outline-none focus:border-cafe-black"
            />
            <button
              type="submit"
              disabled={saving || !newGroupName.trim()}
              className="px-4 py-2 rounded-xl bg-cafe-black text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Plus size={14} />
              Add Group
            </button>
          </form>

          {loading ? (
            <div className="text-center py-12 text-sm text-cafe-grey">Loading add-ons & toppings...</div>
          ) : groups.length === 0 ? (
            <div className="text-center py-12 text-sm text-cafe-grey">
              No add-on or topping groups yet. Create one above!
            </div>
          ) : (
            <div className="space-y-5">
              {groups.map((group) => {
                const draft = newMod[group.id] || { name: '', extraPrice: '', ingredientId: '', ingredientQuantity: '' };
                return (
                  <div key={group.id} className="rounded-2xl border border-cafe-border bg-cafe-bg/40 p-4 space-y-4">
                    {/* Group Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Layers size={16} className="text-amber-700" />
                        <h3 className="font-extrabold text-sm text-cafe-black">{group.name}</h3>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-cafe-surface border border-cafe-border text-cafe-grey">
                          {group.modifiers.length} items
                        </span>
                      </div>
                      <button
                        onClick={() => handleDeleteGroup(group.id)}
                        disabled={saving}
                        className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        Delete Group
                      </button>
                    </div>

                    {/* Category Assignment */}
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey mb-2">
                        Show in Cart for Categories:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {categories.map((cat) => {
                          const active = group.categoryIds.includes(cat.id);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              disabled={saving}
                              onClick={() => handleToggleCategory(group, cat.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1 ${active
                                  ? 'bg-cafe-black text-white border-cafe-black'
                                  : 'bg-cafe-surface text-cafe-grey border-cafe-border hover:text-cafe-black'
                                }`}
                            >
                              {active && <Check size={12} />}
                              {cat.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Modifiers List */}
                    <div className="space-y-2">
                      {group.modifiers.map((mod) => {
                        const isEditing = editingModId === mod.id;
                        if (isEditing) {
                          return (
                            <div
                              key={mod.id}
                              className="grid grid-cols-1 md:grid-cols-12 gap-2 p-2.5 rounded-xl bg-cafe-surface border border-amber-400"
                            >
                              <input
                                type="text"
                                value={editModData.name}
                                onChange={(e) => setEditModData((p) => ({ ...p, name: e.target.value }))}
                                placeholder="Name"
                                className="md:col-span-3 px-2.5 py-1.5 rounded-lg border border-cafe-border text-xs"
                              />
                              <input
                                type="number"
                                value={editModData.extraPrice}
                                onChange={(e) => setEditModData((p) => ({ ...p, extraPrice: e.target.value }))}
                                placeholder="Price (Rs.)"
                                className="md:col-span-2 px-2.5 py-1.5 rounded-lg border border-cafe-border text-xs"
                              />
                              <select
                                value={editModData.ingredientId}
                                onChange={(e) => setEditModData((p) => ({ ...p, ingredientId: e.target.value }))}
                                className="md:col-span-4 px-2.5 py-1.5 rounded-lg border border-cafe-border text-xs bg-white"
                              >
                                <option value="">No Inventory Deduction</option>
                                {ingredients.map((ing) => (
                                  <option key={ing.id} value={ing.id}>
                                    {ing.name} ({ing.baseUnit?.symbol || ''})
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                step="0.01"
                                value={editModData.ingredientQuantity}
                                onChange={(e) => setEditModData((p) => ({ ...p, ingredientQuantity: e.target.value }))}
                                placeholder="Qty"
                                className="md:col-span-1 px-2 py-1.5 rounded-lg border border-cafe-border text-xs"
                              />
                              <div className="md:col-span-2 flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditModifier(mod.id)}
                                  className="flex-1 px-2 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingModId(null)}
                                  className="px-2 py-1.5 rounded-lg border border-cafe-border text-xs font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={mod.id}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-cafe-surface border border-cafe-border/70 text-xs"
                          >
                            <div className="flex items-center gap-3 flex-wrap">
                              <span className="font-extrabold text-cafe-black">{mod.name}</span>
                              <span className="font-mono font-bold text-amber-700 bg-amber-500/10 px-2 py-0.5 rounded-md">
                                +Rs. {mod.extraPrice}
                              </span>
                              {mod.ingredient ? (
                                <span className="text-cafe-grey">
                                  Deducts: <strong className="text-cafe-black">{mod.ingredientQuantity} {mod.ingredient.unitSymbol}</strong> of {mod.ingredient.name}
                                </span>
                              ) : (
                                <span className="text-cafe-grey italic">No inventory link</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingModId(mod.id);
                                  setEditModData({
                                    name: mod.name,
                                    extraPrice: String(mod.extraPrice),
                                    ingredientId: mod.ingredientId || '',
                                    ingredientQuantity: mod.ingredientQuantity ? String(mod.ingredientQuantity) : '',
                                  });
                                }}
                                className="text-xs font-bold text-cafe-black hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteModifier(mod.id)}
                                className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {/* Add New Modifier Row */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2">
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setNewMod((p) => ({ ...p, [group.id]: { ...draft, name: e.target.value } }))
                          }
                          placeholder="Item name (e.g. Whipped Cream)"
                          className="md:col-span-3 px-2.5 py-1.5 rounded-lg border border-cafe-border bg-cafe-surface text-xs"
                        />
                        <input
                          type="number"
                          value={draft.extraPrice}
                          onChange={(e) =>
                            setNewMod((p) => ({ ...p, [group.id]: { ...draft, extraPrice: e.target.value } }))
                          }
                          placeholder="Price (Rs.)"
                          className="md:col-span-2 px-2.5 py-1.5 rounded-lg border border-cafe-border bg-cafe-surface text-xs"
                        />
                        <select
                          value={draft.ingredientId}
                          onChange={(e) =>
                            setNewMod((p) => ({ ...p, [group.id]: { ...draft, ingredientId: e.target.value } }))
                          }
                          className="md:col-span-4 px-2.5 py-1.5 rounded-lg border border-cafe-border bg-cafe-surface text-xs"
                        >
                          <option value="">Link Inventory Ingredient (Optional)</option>
                          {ingredients.map((ing) => (
                            <option key={ing.id} value={ing.id}>
                              {ing.name} ({ing.baseUnit?.symbol || ''})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          value={draft.ingredientQuantity}
                          onChange={(e) =>
                            setNewMod((p) => ({ ...p, [group.id]: { ...draft, ingredientQuantity: e.target.value } }))
                          }
                          placeholder="Qty"
                          className="md:col-span-1 px-2 py-1.5 rounded-lg border border-cafe-border bg-cafe-surface text-xs"
                        />
                        <button
                          type="button"
                          disabled={saving || !draft.name.trim()}
                          onClick={() => handleAddModifier(group.id)}
                          className="md:col-span-2 px-3 py-1.5 rounded-lg bg-cafe-black text-white text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Plus size={13} />
                          Add Item
                        </button>
                      </div>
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
