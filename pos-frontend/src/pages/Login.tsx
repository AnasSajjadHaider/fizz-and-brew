import React, { useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, setAuthToken } from '../services/api.js';
import { Footer } from '../components/Footer';

interface LoginProps {
  onLoginSuccess: (user: any) => void;
}

const STAFF_ROLES = [
  { id: 'cashier', label: 'Cashier' },
  { id: 'admin', label: 'Admin' },
  { id: 'waiter', label: 'Waiter' },
] as const;

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!username.trim() || !password) return;

    setLoading(true);
    setError('');

    try {
      const data = await api.login({ username: username.trim(), password });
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
    setError('');
    passwordInputRef.current?.focus();
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden overflow-y-auto select-none flex flex-col justify-between bg-[#EAE1D5]">
      {/* Full-Screen Storefront Background */}
      <img
        src="/shop-front.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      <div className="relative z-10 flex-1 flex items-center justify-center md:justify-end p-4 md:pr-24 lg:pr-32 xl:pr-40">
        {/* Staff Authentication Card (positioned in the open right area on desktop) */}
        <div className="w-full max-w-[380px] rounded-2xl border border-cafe-border bg-white p-7 sm:p-8 shadow-2xl space-y-6">
        {/* Brand Header */}
        <div className="flex items-center gap-3.5">
          <img
            src="/logo.png"
            alt="Fizz & Brew"
            className="w-12 h-12 rounded-full object-contain border border-cafe-border bg-white shrink-0"
          />
          <div>
            <h1 className="font-extrabold text-xl tracking-tight text-cafe-black leading-tight">
              Fizz &amp; Brew
            </h1>
            <p className="text-[11px] text-cafe-grey font-semibold tracking-widest uppercase mt-0.5">
              Staff Sign In
            </p>
          </div>
        </div>

        {/* Quick Staff Select */}
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey block mb-2">
            Quick Select
          </span>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-cafe-bg border border-cafe-border">
            {STAFF_ROLES.map((role) => {
              const isActive = username === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleQuickSelect(role.id)}
                  className={`h-8 rounded-md text-xs font-bold transition-colors ${isActive
                      ? 'bg-cafe-black text-cafe-bg shadow-sm'
                      : 'text-cafe-grey hover:text-cafe-black'
                    }`}
                >
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="text-xs font-semibold text-cafe-grey block mb-1.5"
            >
              Username
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-cafe-border bg-cafe-bg/60 text-sm font-semibold text-cafe-black placeholder:text-cafe-grey/60 focus:outline-none focus:bg-white focus:border-cafe-black focus:ring-2 focus:ring-cafe-black/10 transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="text-xs font-semibold text-cafe-grey block mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                ref={passwordInputRef}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-cafe-border bg-cafe-bg/60 text-sm font-semibold text-cafe-black placeholder:text-cafe-grey/60 focus:outline-none focus:bg-white focus:border-cafe-black focus:ring-2 focus:ring-cafe-black/10 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-cafe-grey hover:text-cafe-black rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-cafe-black"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 font-semibold"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !username.trim() || !password}
            className="w-full h-11 rounded-lg bg-cafe-black text-cafe-bg text-xs font-bold tracking-wide flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <span>{loading ? 'Signing In...' : 'Sign In'}</span>
            {!loading && <ArrowRight size={15} />}
          </button>
        </form>
        </div>
      </div>

      <Footer className="relative z-10" />
    </div>
  );
};

