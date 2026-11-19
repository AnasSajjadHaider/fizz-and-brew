import React, { useState } from 'react';
import { adminApi, StaffUser } from '../../services/adminApi';
import { X, UserPlus, AlertCircle } from 'lucide-react';

interface AddStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserAdded: (user: StaffUser) => void;
}

export const AddStaffModal: React.FC<AddStaffModalProps> = ({ isOpen, onClose, onUserAdded }) => {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'COUNTER' | 'WAITER' | 'SUPER_ADMIN'>('COUNTER');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim() || !password.trim()) {
      setError('All fields are required.');
      return;
    }

    if (password.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await adminApi.createStaffUser({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        password,
        role,
      });
      onUserAdded(data.user);
      onClose();
      setName('');
      setUsername('');
      setPassword('');
      setRole('COUNTER');
    } catch (err: any) {
      // Review Focus 2: Handle duplicate username and server errors
      setError(err.message || 'Failed to create staff member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs select-none">
      <div className="w-full max-w-md rounded-xl border border-cafe-border bg-cafe-surface p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-cafe-border">
          <div className="flex items-center gap-2">
            <UserPlus size={18} className="text-cafe-black" />
            <h3 className="font-extrabold text-base tracking-tight">Add Staff Member</h3>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded border border-red-300 bg-red-50 text-red-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-cafe-grey block mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bilal Ahmed"
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-cafe-grey block mb-1">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. bilal.pos"
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-cafe-grey block mb-1">
              Initial Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-medium focus:border-cafe-black focus:outline-hidden"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-cafe-grey block mb-1">
              Role & Permissions
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['COUNTER', 'WAITER', 'SUPER_ADMIN'] as const).map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRole(r)}
                  className={`h-9 rounded border text-xs font-bold uppercase transition-all cursor-pointer ${
                    role === r
                      ? 'bg-cafe-black text-cafe-bg border-cafe-black'
                      : 'border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-cafe-black'
                  }`}
                >
                  {r === 'COUNTER' ? 'Cashier' : r === 'WAITER' ? 'Waiter' : 'Admin'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-cafe-border">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="h-9 px-5 rounded bg-cafe-black hover:bg-zinc-800 text-cafe-bg text-xs font-bold transition-colors cursor-pointer"
            >
              {loading ? 'Creating...' : 'Create Staff'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

