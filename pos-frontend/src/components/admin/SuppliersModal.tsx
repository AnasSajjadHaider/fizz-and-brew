import React, { useState, useEffect } from 'react';
import { X, Plus, Truck } from 'lucide-react';
import { api } from '../../services/api';

interface SupplierItem {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  _count?: { ingredients: number };
}

interface SuppliersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export const SuppliersModal: React.FC<SuppliersModalProps> = ({ isOpen, onClose, onChanged }) => {
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadSuppliers = async () => {
    try {
      const res = await api.getSuppliers();
      setSuppliers(res.suppliers || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load vendors');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setError('');
      loadSuppliers();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vendor name is required.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await api.createSupplier({
        name: name.trim(),
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
      });
      setName('');
      setPhone('');
      setAddress('');
      await loadSuppliers();
      onChanged();
    } catch (err: any) {
      setError(err.message || 'Failed to add vendor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-cafe-border/80 pb-3">
          <div className="flex items-center gap-2">
            <Truck size={15} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">Vendors</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleAdd} className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Vendor name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
            />
            <input
              type="text"
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Address / note"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="flex-1 h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
            />
            <button
              type="submit"
              disabled={loading}
              className="h-9 px-3.5 rounded-xl bg-cafe-black text-cafe-bg font-bold hover:bg-cafe-mocha disabled:opacity-40 flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
            >
              <Plus size={14} />
              <span>{loading ? '...' : 'Add'}</span>
            </button>
          </div>
          {error && <p className="text-xs text-red-600 font-bold">{error}</p>}
        </form>

        <div className="pt-2 border-t border-cafe-border/80 space-y-1.5 max-h-60 overflow-y-auto">
          {suppliers.length === 0 ? (
            <p className="text-xs text-cafe-grey text-center py-4">No vendors.</p>
          ) : (
            suppliers.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl border border-cafe-border/80 bg-cafe-bg/50 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <div className="font-bold text-cafe-black truncate">{s.name}</div>
                  {s.phone && <div className="text-[11px] text-cafe-grey font-mono tabular-nums">{s.phone}</div>}
                </div>
                <span className="text-[10px] font-bold tabular-nums px-2 py-0.5 rounded-full bg-cafe-surface border border-cafe-border text-cafe-grey shrink-0">
                  {s._count?.ingredients || 0} items
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

