import React, { useState, useEffect } from 'react';
import { X, Plus } from 'lucide-react';
import { api } from '../../services/api';

export interface UnitOption {
  id: string;
  name: string;
  symbol: string;
}

export interface SupplierOption {
  id: string;
  name: string;
  phone?: string | null;
}

interface AddIngredientModalProps {
  isOpen: boolean;
  units: UnitOption[];
  suppliers: SupplierOption[];
  onClose: () => void;
  onCreated: () => void;
}

export const AddIngredientModal: React.FC<AddIngredientModalProps> = ({
  isOpen,
  units,
  suppliers,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [skuEdited, setSkuEdited] = useState(false);
  const [type, setType] = useState<'RAW_MATERIAL' | 'PACKAGING' | 'READY_GOOD'>('RAW_MATERIAL');
  const [baseUnitId, setBaseUnitId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [currentStock, setCurrentStock] = useState('0');
  const [lowStockThreshold, setLowStockThreshold] = useState('0');
  const [costPerBaseUnit, setCostPerBaseUnit] = useState('0');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setSku('');
      setSkuEdited(false);
      setType('RAW_MATERIAL');
      setBaseUnitId(units[0]?.id || '');
      setSupplierId('');
      setCurrentStock('0');
      setLowStockThreshold('0');
      setCostPerBaseUnit('0');
      setError('');
    }
  }, [isOpen, units]);

  if (!isOpen) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (!skuEdited) {
      const autoSku = val
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 20);
      setSku(autoSku);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Material name is required.');
      return;
    }
    if (!sku.trim()) {
      setError('SKU is required.');
      return;
    }
    if (!baseUnitId) {
      setError('Please select a measurement unit.');
      return;
    }

    const stockNum = Number(currentStock);
    const thresholdNum = Number(lowStockThreshold);
    const costNum = Number(costPerBaseUnit);

    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setError('Initial stock must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(thresholdNum) || thresholdNum < 0) {
      setError('Low stock threshold must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(costNum) || costNum < 0) {
      setError('Cost per unit must be 0 or greater.');
      return;
    }

    setLoading(true);
    try {
      await api.createIngredient({
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        type,
        baseUnitId,
        supplierId: supplierId || null,
        currentStock: stockNum,
        lowStockThreshold: thresholdNum,
        costPerBaseUnit: costNum,
      });
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to add inventory item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-cafe-border/80 pb-3">
          <h3 className="font-black text-sm tracking-tight text-cafe-black">New Item</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {/* Category Type */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Type</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'RAW_MATERIAL', label: 'Raw' },
                  { id: 'PACKAGING', label: 'Packaging' },
                  { id: 'READY_GOOD', label: 'Ready' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id)}
                  className={`h-8 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                    type === opt.id
                      ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                      : 'bg-cafe-bg/60 border-cafe-border text-cafe-black hover:bg-cafe-hover'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Name</label>
            <input
              type="text"
              autoFocus
              required
              placeholder={
                type === 'PACKAGING'
                  ? 'Hot Cup, Straw...'
                  : type === 'READY_GOOD'
                  ? 'Water Bottle, Croissant...'
                  : 'Caramel Syrup, Milk...'
              }
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">SKU</label>
              <input
                type="text"
                required
                placeholder="CARAMEL-SYRUP"
                value={sku}
                onChange={(e) => {
                  setSkuEdited(true);
                  setSku(e.target.value.toUpperCase());
                }}
                className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Unit</label>
              <select
                value={baseUnitId}
                onChange={(e) => setBaseUnitId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Vendor</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            >
              <option value="">None</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Stock</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono tabular-nums font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Min</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono tabular-nums font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Cost</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costPerBaseUnit}
                onChange={(e) => setCostPerBaseUnit(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono tabular-nums font-bold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 font-bold">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 font-bold hover:bg-cafe-hover cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-[2] h-9 rounded-xl bg-cafe-black text-cafe-bg font-bold hover:bg-cafe-mocha disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus size={14} />
              <span>{loading ? '...' : 'Save'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
