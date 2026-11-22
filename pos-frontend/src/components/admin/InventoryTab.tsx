import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { StockAdjustmentModal } from './StockAdjustmentModal';
import { Search, RefreshCw, AlertTriangle, Layers, SlidersHorizontal } from 'lucide-react';

interface IngredientItem {
  id: string;
  name: string;
  sku: string;
  unit: string;
  currentStock: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  isNegative: boolean;
  costPerUnit: number;
}

export const InventoryTab: React.FC = () => {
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
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  const fetchInventory = async (isManual = false) => {
    if (isManual) setLoading(true);
    setError('');
    try {
      const data = await api.getInventory();
      setIngredients(data.ingredients);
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
    .filter((i) =>
      i.name.toLowerCase().includes(search.toLowerCase()) ||
      i.sku.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search raw material or SKU..."
            className="w-full h-9 pl-9 pr-3 rounded border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setFilter('ALL')}
            className={`h-9 px-3 rounded border text-xs font-bold transition-all cursor-pointer ${
              filter === 'ALL'
                ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                : 'border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-cafe-grey'
            }`}
          >
            All ({ingredients.length})
          </button>

          <button
            onClick={() => setFilter('LOW')}
            className={`h-9 px-3 rounded border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              filter === 'LOW'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'border-cafe-border bg-cafe-surface hover:bg-amber-50 text-amber-800'
            }`}
          >
            <AlertTriangle size={13} />
            <span>Low Stock ({lowCount})</span>
          </button>

          {negCount > 0 && (
            <button
              onClick={() => setFilter('NEGATIVE')}
              className={`h-9 px-3 rounded border text-xs font-bold transition-all cursor-pointer ${
                filter === 'NEGATIVE'
                  ? 'bg-red-700 text-white border-red-700'
                  : 'border-cafe-border bg-cafe-surface hover:bg-red-50 text-red-700'
              }`}
            >
              Negative Rush ({negCount})
            </button>
          )}

          <button
            onClick={() => fetchInventory()}
            disabled={loading}
            className="h-9 px-3 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 cursor-pointer ml-1"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Inventory Table */}
      <div className="rounded-xl border border-cafe-border bg-cafe-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/60 text-cafe-grey font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Raw Material</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Current Balance</th>
                <th className="py-3 px-4">Low Stock Limit</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-cafe-grey font-medium">
                    {loading ? 'Checking stock levels...' : 'No inventory items match filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((ing) => (
                  <tr key={ing.id} className="hover:bg-cafe-bg/40 transition-colors">
                    <td className="py-3 px-4 font-bold flex items-center gap-2">
                      <Layers size={14} className="text-cafe-grey" />
                      <span>{ing.name}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-cafe-grey">{ing.sku}</td>
                    <td className="py-3 px-4 font-mono font-extrabold text-sm">
                      <span className={ing.isNegative ? 'text-red-600' : ''}>
                        {ing.currentStock.toLocaleString()} {ing.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-cafe-grey">
                      {ing.lowStockThreshold.toLocaleString()} {ing.unit}
                    </td>
                    <td className="py-3 px-4">
                      {ing.isNegative ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-900 border border-red-300">
                          Negative Stock (Peak Rush)
                        </span>
                      ) : ing.isLowStock ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          Low Stock Alert
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-green-100 text-green-900">
                          Adequate
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleOpenAdjust(ing)}
                        className="h-7 px-3 rounded border border-cafe-black bg-cafe-surface hover:bg-cafe-black hover:text-cafe-bg text-[11px] font-bold flex items-center gap-1 ml-auto transition-colors cursor-pointer"
                      >
                        <SlidersHorizontal size={12} />
                        <span>Adjust</span>
                      </button>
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
        onAdjustmentComplete={fetchInventory}
      />
    </div>
  );
};

