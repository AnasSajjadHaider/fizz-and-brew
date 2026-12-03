import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { StockAdjustmentModal } from './StockAdjustmentModal';
import { AddIngredientModal, UnitOption, SupplierOption } from './AddIngredientModal';
import { AdminPasswordModal } from '../AdminPasswordModal';
import { Search, RefreshCw, AlertTriangle, Layers, SlidersHorizontal, Plus, Truck, Trash2 } from 'lucide-react';

interface IngredientItem {
  id: string;
  name: string;
  sku: string;
  type?: 'RAW_MATERIAL' | 'PACKAGING' | 'READY_GOOD';
  unit: string;
  supplierId?: string | null;
  supplierName?: string | null;
  currentStock: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  isNegative: boolean;
  costPerUnit: number;
}

function formatStockWithUnit(qty: number, unit: string): string {
  const base = `${qty.toLocaleString()} ${unit}`;
  if (unit === 'g') {
    const kg = Math.round((qty / 1000) * 100) / 100;
    return `${base} (${kg.toLocaleString()} kg)`;
  }
  if (unit === 'ml') {
    const liters = Math.round((qty / 1000) * 100) / 100;
    return `${base} (${liters.toLocaleString()} L)`;
  }
  return base;
}

export const InventoryTab: React.FC<{ onOpenVendors?: () => void }> = ({ onOpenVendors }) => {
  // SWR: Initialize instantly from cache
  const [ingredients, setIngredients] = useState<IngredientItem[]>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_inventory');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'LOW' | 'NEGATIVE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'RAW_MATERIAL' | 'PACKAGING' | 'READY_GOOD'>('ALL');
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IngredientItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [error, setError] = useState('');

  const fetchInventory = async (isManual = false) => {
    if (isManual) setLoading(true);
    setError('');
    try {
      const data = await api.getInventory();
      setIngredients(data.ingredients);
      if (data.units) setUnits(data.units);
      if (data.suppliers) setSuppliers(data.suppliers);
      sessionStorage.setItem('fb_cache_inventory', JSON.stringify(data.ingredients));
    } catch (err: any) {
      setError(err.message || 'Failed to load inventory stock');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const handleOpenAdjust = (ing: IngredientItem) => {
    setSelectedIngredient(ing);
    setIsModalOpen(true);
  };

  const lowCount = ingredients.filter((i) => i.isLowStock).length;
  const negCount = ingredients.filter((i) => i.isNegative).length;

  const filtered = ingredients
    .filter((i) => {
      if (filter === 'LOW') return i.isLowStock;
      if (filter === 'NEGATIVE') return i.isNegative;
      return true;
    })
    .filter((i) => {
      if (typeFilter === 'ALL') return true;
      return (i.type || 'RAW_MATERIAL') === typeFilter;
    })
    .filter((i) =>
      i.name.toLowerCase().includes(search.toLowerCase()) ||
      i.sku.toLowerCase().includes(search.toLowerCase())
    );

  const totalStockValue = Math.round(
    filtered.reduce((sum, i) => sum + Math.max(0, i.currentStock) * Number(i.costPerUnit || 0), 0) * 100
  ) / 100;

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="relative w-full lg:flex-1 lg:max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item or SKU..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setFilter('ALL')}
            className={`h-9 px-3 rounded-xl border text-xs font-bold tabular-nums transition-all cursor-pointer ${
              filter === 'ALL'
                ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                : 'border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-cafe-grey'
            }`}
          >
            All ({ingredients.length})
          </button>

          <button
            onClick={() => setFilter('LOW')}
            className={`h-9 px-3 rounded-xl border text-xs font-bold tabular-nums flex items-center gap-1.5 transition-all cursor-pointer ${
              filter === 'LOW'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'border-cafe-border bg-cafe-surface hover:bg-amber-50 text-amber-800'
            }`}
          >
            <AlertTriangle size={13} />
            <span>Low ({lowCount})</span>
          </button>

          {negCount > 0 && (
            <button
              onClick={() => setFilter('NEGATIVE')}
              className={`h-9 px-3 rounded-xl border text-xs font-bold tabular-nums transition-all cursor-pointer ${
                filter === 'NEGATIVE'
                  ? 'bg-red-700 text-white border-red-700'
                  : 'border-cafe-border bg-cafe-surface hover:bg-red-50 text-red-700'
              }`}
            >
              Negative ({negCount})
            </button>
          )}

          <button
            onClick={() => fetchInventory(true)}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ml-1"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          {onOpenVendors && (
            <button
              type="button"
              onClick={onOpenVendors}
              className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Truck size={14} />
              <span>Vendors</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Category Type Filter Pills + Total Inventory Value */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'RAW_MATERIAL', label: 'Raw' },
              { id: 'PACKAGING', label: 'Packaging' },
              { id: 'READY_GOOD', label: 'Ready' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setTypeFilter(pill.id)}
              className={`h-7 px-3 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
                typeFilter === pill.id
                  ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                  : 'bg-cafe-surface border-cafe-border text-cafe-grey hover:text-cafe-black'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="px-3 py-1 rounded-full bg-cafe-surface border border-cafe-border text-xs font-bold text-cafe-black font-mono tabular-nums">
          Value: Rs. {totalStockValue.toLocaleString()}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Inventory: Mobile Vertical Cards (< md) + Desktop Table (md+) */}
      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey font-medium">
            {loading ? 'Loading...' : 'No items.'}
          </div>
        ) : (
          filtered.map((ing) => (
            <div
              key={ing.id}
              className="p-3.5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <Layers size={15} className="text-cafe-grey shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-cafe-black leading-tight truncate">{ing.name}</div>
                    <div className="text-[11px] font-semibold text-cafe-grey truncate">
                      {ing.type === 'PACKAGING'
                        ? 'Packaging'
                        : ing.type === 'READY_GOOD'
                        ? 'Ready'
                        : 'Raw'}
                      {ing.supplierName ? ` · ${ing.supplierName}` : ''}
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  {ing.isNegative ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-900 border border-red-300">
                      Negative
                    </span>
                  ) : ing.isLowStock ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                      Low
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-green-100 text-green-900">
                      OK
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-cafe-bg/40 p-2.5 rounded-xl border border-cafe-border/60">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">Balance</span>
                  <span className={`font-mono tabular-nums font-extrabold text-sm ${ing.isNegative ? 'text-red-600' : 'text-cafe-black'}`}>
                    {formatStockWithUnit(ing.currentStock, ing.unit)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">Value</span>
                  <span className="font-mono tabular-nums font-bold text-sm text-cafe-black">
                    Rs. {(Math.round(Math.max(0, ing.currentStock) * Number(ing.costPerUnit || 0) * 100) / 100).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">Unit Cost</span>
                  <div className="font-mono tabular-nums text-cafe-black">
                    Rs. {Number(ing.costPerUnit || 0).toLocaleString()} / {ing.unit}
                  </div>
                  {(ing.unit === 'g' || ing.unit === 'ml') && (
                    <div className="text-[10px] text-cafe-grey font-mono tabular-nums">
                      (Rs. {(Math.round(Number(ing.costPerUnit || 0) * 1000 * 100) / 100).toLocaleString()} /{' '}
                      {ing.unit === 'g' ? 'kg' : 'L'})
                    </div>
                  )}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">Min</span>
                  <span className="font-mono tabular-nums text-cafe-grey font-semibold">
                    {formatStockWithUnit(ing.lowStockThreshold, ing.unit)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="font-mono text-[11px] text-cafe-grey truncate">{ing.sku}</span>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleOpenAdjust(ing)}
                    title="Adjust"
                    aria-label="Adjust Stock"
                    className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal size={13} />
                  </button>
                  <button
                    onClick={() => {
                      setError('');
                      setDeleteTarget(ing);
                    }}
                    title="Delete Item"
                    aria-label={`Delete ${ing.name}`}
                    className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-red-600 hover:text-white hover:border-red-600 text-cafe-grey inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Inventory Table (Desktop md+) */}
      <div className="hidden md:block rounded-2xl border border-cafe-border bg-cafe-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey font-bold uppercase tracking-widest text-[10px]">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Balance</th>
                <th className="py-3 px-4">Unit Cost</th>
                <th className="py-3 px-4">Value</th>
                <th className="py-3 px-4">Min</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-cafe-grey font-medium">
                    {loading ? 'Loading...' : 'No items.'}
                  </td>
                </tr>
              ) : (
                filtered.map((ing) => (
                  <tr key={ing.id} className="hover:bg-cafe-bg/45 transition-colors">
                    <td className="py-3 px-4 font-bold text-cafe-black">
                      <div className="flex items-center gap-2">
                        <Layers size={14} className="text-cafe-grey shrink-0" />
                        <div>
                          <div>{ing.name}</div>
                          <div className="text-[10px] font-semibold text-cafe-grey">
                            {ing.type === 'PACKAGING'
                              ? 'Packaging'
                              : ing.type === 'READY_GOOD'
                              ? 'Ready'
                              : 'Raw'}
                            {ing.supplierName ? ` · ${ing.supplierName}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-cafe-grey">{ing.sku}</td>
                    <td className="py-3 px-4 font-mono tabular-nums font-extrabold text-sm">
                      <span className={ing.isNegative ? 'text-red-600' : 'text-cafe-black'}>
                        {formatStockWithUnit(ing.currentStock, ing.unit)}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-cafe-black">
                      <div>Rs. {Number(ing.costPerUnit || 0).toLocaleString()} / {ing.unit}</div>
                      {(ing.unit === 'g' || ing.unit === 'ml') && (
                        <div className="text-[10px] text-cafe-grey">
                          (Rs. {(Math.round(Number(ing.costPerUnit || 0) * 1000 * 100) / 100).toLocaleString()} /{' '}
                          {ing.unit === 'g' ? 'kg' : 'L'})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-cafe-black">
                      Rs. {(Math.round(Math.max(0, ing.currentStock) * Number(ing.costPerUnit || 0) * 100) / 100).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-cafe-grey">
                      {formatStockWithUnit(ing.lowStockThreshold, ing.unit)}
                    </td>
                    <td className="py-3 px-4">
                      {ing.isNegative ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-900 border border-red-300">
                          Negative
                        </span>
                      ) : ing.isLowStock ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          Low
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-green-100 text-green-900">
                          OK
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenAdjust(ing)}
                          title="Adjust"
                          aria-label="Adjust Stock"
                          className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <SlidersHorizontal size={13} />
                        </button>
                        <button
                          onClick={() => {
                            setError('');
                            setDeleteTarget(ing);
                          }}
                          title="Delete Item"
                          aria-label={`Delete ${ing.name}`}
                          className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-red-600 hover:text-white hover:border-red-600 text-cafe-grey inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <StockAdjustmentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        ingredient={selectedIngredient}
        suppliers={suppliers}
        onAdjustmentComplete={() => fetchInventory(true)}
      />

      <AddIngredientModal
        isOpen={isAddModalOpen}
        units={units}
        suppliers={suppliers}
        onClose={() => setIsAddModalOpen(false)}
        onCreated={() => fetchInventory(true)}
      />

      <AdminPasswordModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete "${deleteTarget.name}" (${deleteTarget.sku})` : 'Delete Inventory Item'}
        onClose={() => setDeleteTarget(null)}
        onVerify={async (password) => {
          if (!deleteTarget) return false;
          try {
            await api.deleteIngredient(deleteTarget.id, password);
            setIngredients((prev) => {
              const next = prev.filter((item) => item.id !== deleteTarget.id);
              try {
                sessionStorage.setItem('fb_cache_inventory', JSON.stringify(next));
              } catch {}
              return next;
            });
            return true;
          } catch (err: any) {
            const msg = err?.message || 'Failed to delete inventory item';
            if (msg.toLowerCase().includes('invalid admin password')) {
              return false;
            }
            setError(msg);
            setDeleteTarget(null);
            return false;
          }
        }}
        onSuccess={() => {
          setDeleteTarget(null);
          fetchInventory(true);
        }}
      />
    </div>
  );
};

