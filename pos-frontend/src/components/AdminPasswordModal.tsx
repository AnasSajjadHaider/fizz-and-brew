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
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xs rounded-2xl border border-cafe-border bg-cafe-surface p-5 shadow-2xl space-y-3">
        <h3 className="font-black text-sm tracking-tight text-cafe-black">{title}</h3>
        <p className="text-xs text-cafe-grey">Admin password required.</p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            autoFocus
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold focus:outline-hidden focus:border-cafe-black"
          />

          {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-cafe-border/80">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 text-xs font-bold hover:bg-cafe-hover cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !password}
              className="h-9 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha disabled:opacity-40 cursor-pointer transition-colors"
            >
              Approve
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

