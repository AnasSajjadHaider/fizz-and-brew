import React, { useState } from 'react';

interface AdminPasswordModalProps {
  isOpen: boolean;
  title?: string;
  onClose: () => void;
  onVerify: (password: string) => Promise<boolean>;
  onSuccess: () => void;
}

export const AdminPasswordModal: React.FC<AdminPasswordModalProps> = ({
  isOpen,
  title = 'Admin Authorization',
  onClose,
  onVerify,
  onSuccess,
}) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!password) return;
    setLoading(true);
    setError('');

    const verified = await onVerify(password);
    setLoading(false);
    if (verified) {
      setPassword('');
      onSuccess();
    } else {
      setError('Invalid password');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-xs rounded border border-cafe-border bg-cafe-bg p-4 shadow-xl space-y-3">
        <h3 className="font-bold text-sm">{title}</h3>
        <p className="text-xs text-cafe-grey">Enter Admin Password to approve this action.</p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            autoFocus
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-surface text-sm focus:outline-none"
          />

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-cafe-border">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded border border-cafe-border bg-cafe-surface text-xs font-bold hover:bg-cafe-hover"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !password}
              className="h-9 rounded bg-cafe-black text-cafe-bg text-xs font-bold disabled:opacity-40"
            >
              Approve
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

