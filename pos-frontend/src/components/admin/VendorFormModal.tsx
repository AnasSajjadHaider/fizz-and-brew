import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Truck, AlertCircle, Trash2 } from 'lucide-react';
import { adminApi, VendorAccountItem } from '../../services/adminApi';

interface VendorFormModalProps {
  isOpen: boolean;
  mode: 'CREATE' | 'EDIT' | 'OPENING';
  vendor?: VendorAccountItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export const VendorFormModal: React.FC<VendorFormModalProps> = ({
  isOpen,
  mode,
  vendor,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [openingType, setOpeningType] = useState<'NONE' | 'PAYABLE' | 'ADVANCE'>('NONE');
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingDate, setOpeningDate] = useState('');
  const [openingNotes, setOpeningNotes] = useState('');
  const [openingKey, setOpeningKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const localNow = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const randKey = `opn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (mode === 'EDIT' && vendor) {
      setName(vendor.name || '');
      setPhone(vendor.phone || '');
      setEmail(vendor.email || '');
      setAddress(vendor.address || '');
      setOpeningType('NONE');
      setOpeningAmount('');
      setOpeningDate(localNow);
      setOpeningNotes('');
      setOpeningKey(randKey);
    } else if (mode === 'OPENING') {
      setOpeningType('PAYABLE');
      setOpeningAmount('');
      setOpeningDate(localNow);
      setOpeningNotes('');
      setOpeningKey(randKey);
    } else {
      setName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setOpeningType('NONE');
      setOpeningAmount('');
      setOpeningDate(localNow);
      setOpeningNotes('');
      setOpeningKey(randKey);
    }
  }, [isOpen, mode, vendor]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'OPENING') {
      if (!vendor) return;
      const amt = Number(openingAmount);
      if (!Number.isFinite(amt) || amt <= 0) {
        setError('Enter a valid opening balance greater than zero.');
        return;
      }
      if (openingType === 'NONE') {
        setError('Select Payable (To Pay) or Advance (To Receive).');
        return;
      }
      try {
        setSaving(true);
        await adminApi.setVendorOpeningBalance(vendor.id, {
          balanceType: openingType,
          amount: amt,
          entryDate: openingDate ? new Date(openingDate).toISOString() : undefined,
          notes: openingNotes.trim() || undefined,
          idempotencyKey: openingKey || undefined,
        });
        onSaved();
        onClose();
      } catch (err: any) {
        setError(err.message || 'Failed to set opening balance');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!name.trim()) {
      setError('Vendor name is required.');
      return;
    }

    if (mode === 'CREATE' && openingType !== 'NONE') {
      const amt = Number(openingAmount);
      if (!Number.isFinite(amt) || amt <= 0) {
        setError('Enter a valid opening balance greater than zero.');
        return;
      }
    }

    try {
      setSaving(true);
      if (mode === 'EDIT' && vendor) {
        await adminApi.updateSupplier(vendor.id, {
          name: name.trim(),
          phone: phone.trim() || null,
          email: email.trim() || null,
          address: address.trim() || null,
        });
      } else {
        await adminApi.createSupplier({
          name: name.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          ...(openingType !== 'NONE'
            ? {
                openingBalance: {
                  balanceType: openingType,
                  amount: Number(openingAmount),
                  entryDate: openingDate ? new Date(openingDate).toISOString() : undefined,
                  notes: openingNotes.trim() || undefined,
                  idempotencyKey: openingKey || undefined,
                },
              }
            : {}),
        });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save vendor');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (!vendor) return;
    if (!window.confirm(`Archive vendor "${vendor.name}"?`)) return;
    try {
      setSaving(true);
      setError('');
      await adminApi.updateSupplier(vendor.id, { isActive: false });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to archive vendor');
    } finally {
      setSaving(false);
    }
  };

  const title =
    mode === 'EDIT' ? 'Edit Vendor' : mode === 'OPENING' ? `Opening Balance · ${vendor?.name || ''}` : 'New Vendor';

  return createPortal(
    <div className="fixed inset-0 z-[60] !mt-0 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-cafe-border/80 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Truck size={16} className="text-cafe-black shrink-0" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black truncate">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-3 text-xs">
          {mode !== 'OPENING' && (
            <>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                  Vendor Name *
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Al-Noor Dairy, Roast Lab..."
                  className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="billing@vendor.pk"
                    className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
                  Address / Notes
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Market / Shop address..."
                  className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
                />
              </div>
            </>
          )}

          {mode !== 'EDIT' && (
            <div className="p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/45 space-y-2.5">
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
                Opening Balance {mode === 'CREATE' ? '(Optional)' : '*'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {mode === 'CREATE' && (
                  <button
                    type="button"
                    onClick={() => setOpeningType('NONE')}
                    className={`h-8 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      openingType === 'NONE'
                        ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                        : 'bg-cafe-surface border-cafe-border text-cafe-grey'
                    }`}
                  >
                    Rs. 0
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpeningType('PAYABLE')}
                  className={`h-8 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    openingType === 'PAYABLE'
                      ? 'bg-amber-800 text-white border-amber-800'
                      : 'bg-cafe-surface border-cafe-border text-cafe-black'
                  }`}
                >
                  Payable (Credit)
                </button>
                <button
                  type="button"
                  onClick={() => setOpeningType('ADVANCE')}
                  className={`h-8 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    openingType === 'ADVANCE'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-cafe-surface border-cafe-border text-cafe-black'
                  }`}
                >
                  Advance (Debit)
                </button>
              </div>

              {openingType !== 'NONE' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={openingAmount}
                      onChange={(e) => setOpeningAmount(e.target.value)}
                      placeholder="Amount Rs."
                      className="h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface font-mono tabular-nums font-bold focus:outline-hidden focus:border-cafe-black"
                    />
                    <input
                      type="datetime-local"
                      value={openingDate}
                      onChange={(e) => setOpeningDate(e.target.value)}
                      aria-label="Opening Date"
                      className="h-9 px-2 rounded-xl border border-cafe-border bg-cafe-surface font-mono text-[11px] font-medium focus:outline-hidden focus:border-cafe-black"
                    />
                  </div>
                  <input
                    type="text"
                    value={openingNotes}
                    onChange={(e) => setOpeningNotes(e.target.value)}
                    placeholder="Cutover note..."
                    className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface font-medium focus:outline-hidden focus:border-cafe-black"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-cafe-border/80">
          {mode === 'EDIT' && vendor ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleDeactivate}
              className="h-9 px-3 rounded-xl hover:bg-red-50 text-red-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 size={14} />
              <span>Archive</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-xl bg-cafe-black hover:bg-cafe-mocha text-cafe-bg text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
};

