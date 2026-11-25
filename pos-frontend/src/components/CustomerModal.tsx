import React, { useState } from 'react';

interface CustomerModalProps {
  isOpen: boolean;
  initialName?: string;
  initialPhone?: string;
  onClose: () => void;
  onSave: (name?: string, phone?: string) => void;
}

export const CustomerModal: React.FC<CustomerModalProps> = ({
  isOpen,
  initialName = '',
  initialPhone = '',
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSave(name.trim() || undefined, phone.trim() || undefined);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-4">
        <div className="flex justify-between items-center border-b border-cafe-border/80 pb-2.5">
          <h2 className="font-black text-sm tracking-tight text-cafe-black">Customer</h2>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Phone</label>
            <input
              type="tel"
              placeholder="03001234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoFocus
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-mono tabular-nums font-semibold focus:outline-hidden focus:border-cafe-black"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">Name</label>
            <input
              type="text"
              placeholder="Name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold focus:outline-hidden focus:border-cafe-black"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-cafe-border/80">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-xs font-bold cursor-pointer transition-colors"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => onSave(name.trim() || undefined, phone.trim() || undefined)}
            className="h-9 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha cursor-pointer transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

