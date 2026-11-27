import React, { useState, useEffect, useCallback } from 'react';
import { Monitor } from 'lucide-react';
import { CashierPOS } from './pages/CashierPOS.js';
import { AdminDashboard } from './pages/AdminDashboard.js';
import { WaiterTablet } from './pages/WaiterTablet.js';
import { CustomerDisplay } from './pages/CustomerDisplay.js';
import { Login } from './pages/Login.js';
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
      <WaiterTablet
        currentUser={currentUser}
        onLogout={handleLogout}
        onSwitchToPOS={currentUser?.role !== 'WAITER' ? () => switchView('POS') : undefined}
      />
    );
  }

  // 2. Admin Dashboard View
  if (viewMode === 'ADMIN' && currentUser?.role === 'SUPER_ADMIN') {
    return (
      <>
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
      </>
    );
  }

  // 3. Cashier POS View
  return (
    <CashierPOS
      userRole={currentUser?.role}
      onOpenAdmin={() => switchView('ADMIN')}
      onLogout={handleLogout}
    />
  );
};
