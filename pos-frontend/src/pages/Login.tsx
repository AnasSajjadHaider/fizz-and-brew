import React, { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api, setAuthToken } from '../services/api.js';

interface LoginProps {
  onLoginSuccess: (user: any) => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!username || !password) return;

    setLoading(true);
    setError('');

    try {
      const data = await api.login({ username, password });
      setAuthToken(data.token);
      localStorage.setItem('fb_user', JSON.stringify(data.user));
      onLoginSuccess(data.user);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSelect = (u: string) => {
    setUsername(u);
    setPassword('');
    passwordInputRef.current?.focus();
  };

  return (
    <div className="h-screen w-screen bg-cafe-bg text-cafe-black flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-sm rounded-xl border border-cafe-border bg-cafe-surface p-6 shadow-xl space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <img
            src="/logo.png"
            alt="Fizz & Brew"
            className="w-20 h-20 mx-auto rounded-full object-contain shadow-sm border border-cafe-border bg-white"
          />
          <h1 className="font-extrabold text-2xl tracking-tight">Fizz & Brew</h1>
          <p className="text-xs text-cafe-grey font-medium tracking-wider uppercase">The Spot For Chill</p>
        </div>

        {/* Quick Staff Select Chips */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey block mb-1.5">
            Quick Select Staff
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => handleQuickSelect('cashier')}
              className={`h-8 rounded border text-xs font-bold transition-all ${
                username === 'cashier' ? 'bg-cafe-black text-cafe-bg' : 'border-cafe-border bg-cafe-bg hover:bg-cafe-hover'
              }`}
            >
              Cashier
            </button>
            <button
              type="button"
              onClick={() => handleQuickSelect('admin')}
              className={`h-8 rounded border text-xs font-bold transition-all ${
                username === 'admin' ? 'bg-cafe-black text-cafe-bg' : 'border-cafe-border bg-cafe-bg hover:bg-cafe-hover'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickSelect('waiter')}
              className={`h-8 rounded border text-xs font-bold transition-all ${
                username === 'waiter' ? 'bg-cafe-black text-cafe-bg' : 'border-cafe-border bg-cafe-bg hover:bg-cafe-hover'
              }`}
            >
              Waiter
            </button>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-cafe-grey block mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-cafe-grey block mb-1">Password</label>
            <input
              ref={passwordInputRef}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3 rounded border border-cafe-border bg-cafe-bg text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-cafe-black"
            />
          </div>

          {error && <p className="text-xs text-red-600 font-bold">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded bg-cafe-black text-cafe-bg text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            <span>Sign In</span>
            <ArrowRight size={14} />
          </button>
        </form>
      </div>
    </div>
  );
};

