import React, { useState, useEffect, useCallback } from 'react';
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

  // Determine initial view from role, URL hash, or localStorage
  const getInitialViewMode = (user: any): ViewMode => {
    const hash = window.location.hash;
    if (hash.startsWith('#/admin') && user?.role === 'SUPER_ADMIN') return 'ADMIN';
    if (hash.startsWith('#/waiter')) return 'WAITER';
    if (user?.role === 'WAITER') return 'WAITER';
    const stored = localStorage.getItem('fb_view_mode') as ViewMode | null;
    if (stored === 'ADMIN' && user?.role === 'SUPER_ADMIN') return 'ADMIN';
    if (stored === 'WAITER') return 'WAITER';
    return 'POS';
  };

  const [viewMode, setViewMode] = useState<ViewMode>(() => getInitialViewMode(currentUser));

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
  }, []);

  useEffect(() => {
    const handleLocationChange = () => {
      setRoute(window.location.pathname);
      const hash = window.location.hash;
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
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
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
      <AdminDashboard
        currentUser={currentUser}
        onBackToPOS={() => switchView('POS')}
        onLogout={handleLogout}
      />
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
