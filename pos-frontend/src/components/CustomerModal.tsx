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
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded border border-cafe-border bg-cafe-bg p-4 shadow-xl space-y-4">
        <div className="flex justify-between items-center border-b border-cafe-border pb-2">
          <h2 className="font-bold text-sm">Customer Info (Optional)</h2>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-cafe-grey block mb-1">Phone Number</label>
            <input
              type="tel"
              placeholder="03001234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoFocus
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-surface text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-cafe-grey block mb-1">Customer Name</label>
            <input
              type="text"
              placeholder="e.g. Hamza"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-surface text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-cafe-border">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => onSave(name.trim() || undefined, phone.trim() || undefined)}
            className="h-10 rounded bg-cafe-black text-cafe-bg text-xs font-bold hover:opacity-90"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

