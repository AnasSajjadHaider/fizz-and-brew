import React, { useState, useEffect, useCallback } from 'react';
import { Monitor } from 'lucide-react';
import { CashierPOS } from './pages/CashierPOS.js';
import { AdminDashboard } from './pages/AdminDashboard.js';
import { WaiterTablet } from './pages/WaiterTablet.js';
import { CustomerDisplay } from './pages/CustomerDisplay.js';
import { Login } from './pages/Login.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { getAuthToken, removeAuthToken } from './services/api.js';

type ViewMode = 'POS' | 'ADMIN' | 'WAITER';

export const App: React.FC = () => {
  const [route, setRoute] = useState<string>(window.location.pathname);
  const [authToken, setAuthTokenState] = useState<string | null>(getAuthToken());
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const stored = localStorage.getItem('fb_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const isMobileViewport = () => typeof window !== 'undefined' && window.innerWidth < 768;

  // Determine initial view from role, URL hash, or localStorage
  const getInitialViewMode = (user: any): ViewMode => {
    const hash = window.location.hash;
    if (user?.role === 'SUPER_ADMIN' && isMobileViewport()) return 'ADMIN';
    if (hash.startsWith('#/admin') && user?.role === 'SUPER_ADMIN') return 'ADMIN';
    if (hash.startsWith('#/waiter')) return 'WAITER';
    if (user?.role === 'WAITER') return 'WAITER';
    const stored = localStorage.getItem('fb_view_mode') as ViewMode | null;
    if (stored === 'ADMIN' && user?.role === 'SUPER_ADMIN') return 'ADMIN';
    if (stored === 'WAITER') return 'WAITER';
    return 'POS';
  };

  const [viewMode, setViewMode] = useState<ViewMode>(() => getInitialViewMode(currentUser));
  const [showDesktopOnlyModal, setShowDesktopOnlyModal] = useState(false);

  useEffect(() => {
    const handleSessionExpired = () => {
      setAuthTokenState(null);
      setCurrentUser(null);
      removeAuthToken();
      localStorage.removeItem('fb_user');
      localStorage.removeItem('fb_view_mode');
      localStorage.removeItem('fb_admin_tab');
      sessionStorage.clear();
      window.location.hash = '';
    };

    window.addEventListener('fb_session_expired', handleSessionExpired);
    return () => {
      window.removeEventListener('fb_session_expired', handleSessionExpired);
    };
  }, []);

  // Silent auto-refresh when a new Vercel build is deployed (only when carts are idle)
  useEffect(() => {
    const currentScript = document
      .querySelector('script[type="module"][src*="/assets/index-"]')
      ?.getAttribute('src');
    if (!currentScript) return;

    let pendingReload = false;
    const isSafeToReload = () => {
      try {
        const cashierCart = JSON.parse(sessionStorage.getItem('fb_active_cart') || '[]');
        const waiterCart = JSON.parse(sessionStorage.getItem('fb_waiter_cart') || '[]');
        if ((Array.isArray(cashierCart) && cashierCart.length > 0) || (Array.isArray(waiterCart) && waiterCart.length > 0)) {
          return false;
        }
      } catch {}
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return false;
      }
      return true;
    };

    const checkForUpdate = async () => {
      if (document.visibilityState === 'hidden') return;
      if (pendingReload) {
        if (isSafeToReload()) window.location.reload();
        return;
      }
      try {
        const res = await fetch(`/index.html?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const html = await res.text();
        const match = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
        if (match && match[1] && match[1] !== currentScript) {
          pendingReload = true;
          if (isSafeToReload()) {
            window.location.reload();
          }
        }
      } catch {
        // Ignore offline/network blips
      }
    };

    const checkInterval = setInterval(checkForUpdate, 5 * 60 * 1000);
    const pendingInterval = setInterval(() => {
      if (pendingReload && isSafeToReload()) {
        window.location.reload();
      }
    }, 10_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkForUpdate();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(checkInterval);
      clearInterval(pendingInterval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Sync view switch with URL hash and localStorage
  const switchView = useCallback((mode: ViewMode) => {
    if (mode === 'POS' && currentUser?.role === 'SUPER_ADMIN' && isMobileViewport()) {
      setShowDesktopOnlyModal(true);
      return;
    }
    setViewMode(mode);
    localStorage.setItem('fb_view_mode', mode);
    if (mode === 'ADMIN') {
      if (!window.location.hash.startsWith('#/admin')) {
        window.location.hash = '#/admin';
      }
    } else if (mode === 'WAITER') {
      if (!window.location.hash.startsWith('#/waiter')) {
        window.location.hash = '#/waiter';
      }
    } else {
      window.location.hash = '#/pos';
    }
  }, [currentUser]);

  useEffect(() => {
    const handleLocationChange = () => {
      setRoute(window.location.pathname);
      const hash = window.location.hash;
      if (currentUser?.role === 'SUPER_ADMIN' && isMobileViewport()) {
        setViewMode('ADMIN');
        localStorage.setItem('fb_view_mode', 'ADMIN');
        if (!hash.startsWith('#/admin')) {
          window.location.hash = '#/admin';
        }
        return;
      }
      if (hash.startsWith('#/admin') && currentUser?.role === 'SUPER_ADMIN') {
        setViewMode('ADMIN');
        localStorage.setItem('fb_view_mode', 'ADMIN');
      } else if (hash.startsWith('#/waiter')) {
        setViewMode('WAITER');
        localStorage.setItem('fb_view_mode', 'WAITER');
      } else if (hash.startsWith('#/pos')) {
        setViewMode('POS');
        localStorage.setItem('fb_view_mode', 'POS');
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('resize', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('resize', handleLocationChange);
    };
  }, [currentUser]);

  // Customer Display route doesn't require cashier auth
  if (route === '/customer-display' || window.location.hash === '#/customer-display') {
    return <CustomerDisplay />;
  }

  // If no auth token, show Login screen
  if (!authToken) {
    return (
      <Login
        onLoginSuccess={(user) => {
          setAuthTokenState(getAuthToken());
          setCurrentUser(user);
          const initialMode = getInitialViewMode(user);
          setViewMode(initialMode);
          localStorage.setItem('fb_view_mode', initialMode);
          if (initialMode === 'WAITER') window.location.hash = '#/waiter';
          else if (initialMode === 'ADMIN') window.location.hash = '#/admin';
        }}
      />
    );
  }

  const handleLogout = () => {
    removeAuthToken();
    localStorage.removeItem('fb_user');
    localStorage.removeItem('fb_view_mode');
    localStorage.removeItem('fb_admin_tab');
    window.location.hash = '';
    setAuthTokenState(null);
    setCurrentUser(null);
    setViewMode('POS');
  };

  // 1. Waiter Tablet View (Floor Staff or manually toggled)
  if (viewMode === 'WAITER' || currentUser?.role === 'WAITER') {
    return (
      <ErrorBoundary fallbackTitle="Waiter Tablet Error">
        <WaiterTablet
          currentUser={currentUser}
          onLogout={handleLogout}
          onSwitchToPOS={currentUser?.role !== 'WAITER' ? () => switchView('POS') : undefined}
        />
      </ErrorBoundary>
    );
  }

  // 2. Admin Dashboard View
  if (viewMode === 'ADMIN' && currentUser?.role === 'SUPER_ADMIN') {
    return (
      <ErrorBoundary fallbackTitle="Admin Dashboard Error">
        <AdminDashboard
          currentUser={currentUser}
          onBackToPOS={() => switchView('POS')}
          onLogout={handleLogout}
        />
        {showDesktopOnlyModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Use Desktop"
            onClick={() => setShowDesktopOnlyModal(false)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 select-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-2xl border border-cafe-border bg-cafe-surface p-5 text-center space-y-4 shadow-2xl"
            >
              <div className="w-11 h-11 mx-auto rounded-full bg-cafe-bg border border-cafe-border flex items-center justify-center text-cafe-black">
                <Monitor size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black tracking-tight text-cafe-black">Use Desktop</h3>
                <p className="text-xs text-cafe-grey">POS is only available on Desktop.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowDesktopOnlyModal(false)}
                className="w-full h-10 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold transition-colors cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </ErrorBoundary>
    );
  }

  // 3. Cashier POS View
  return (
    <ErrorBoundary fallbackTitle="Cashier POS Error">
      <CashierPOS
        userRole={currentUser?.role}
        onOpenAdmin={() => switchView('ADMIN')}
        onLogout={handleLogout}
      />
    </ErrorBoundary>
  );
};
