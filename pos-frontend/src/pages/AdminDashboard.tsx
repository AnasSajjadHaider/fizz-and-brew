import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { OverviewTab } from '../components/admin/OverviewTab';
import { OrdersTab } from '../components/admin/OrdersTab';
import { StaffTab } from '../components/admin/StaffTab';
import { InventoryTab } from '../components/admin/InventoryTab';
import { MenuTab } from '../components/admin/MenuTab';
import { ShiftsTab } from '../components/admin/ShiftsTab';
import { CouponsTab } from '../components/admin/CouponsTab';
import { CustomersTab } from '../components/admin/CustomersTab';
import { BackupSettingsPanel } from '../components/admin/BackupSettingsPanel';
import { WebsiteSettingsPanel } from '../components/admin/WebsiteSettingsPanel';
import { BrewBuddyAdminPanel } from '../components/admin/BrewBuddyAdminPanel';
import { NewBadge } from '../components/admin/NewBadge';
import { VendorsTab } from '../components/admin/VendorsTab';
import { VendorPaymentsTab } from '../components/admin/VendorPaymentsTab';
import { api } from '../services/api';
import { adminApi, ShiftHistoryItem } from '../services/adminApi';
import { Search, ShieldAlert, X } from 'lucide-react';

interface AdminDashboardProps {
  currentUser: {
    userId: string;
    username: string;
    role: string;
    name: string;
  } | null;
  onBackToPOS: () => void;
  onLogout: () => void;
}

type TabType =
  | 'overview'
  | 'orders'
  | 'staff'
  | 'inventory'
  | 'vendors'
  | 'vendor-payments'
  | 'menu'
  | 'shifts'
  | 'coupons'
  | 'customers'
  | 'website'
  | 'brew-buddy'
  | 'backup';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  onBackToPOS,
  onLogout,
}) => {
  // Read initial tab from URL hash or localStorage so refresh stays on the exact tab
  const getInitialTab = (): TabType => {
    const hash = window.location.hash;
    const match = hash.match(/tab=([a-z-]+)/);
    const validTabs: TabType[] = [
      'overview',
      'orders',
      'staff',
      'inventory',
      'vendors',
      'vendor-payments',
      'menu',
      'shifts',
      'coupons',
      'customers',
      'website',
      'brew-buddy',
      'backup',
    ];
    if (match && validTabs.includes(match[1] as TabType)) {
      return match[1] as TabType;
    }
    const stored = localStorage.getItem('fb_admin_tab');
    if (stored && validTabs.includes(stored as TabType)) {
      return stored as TabType;
    }
    return 'overview';
  };

  const [activeTab, setActiveTabState] = useState<TabType>(getInitialTab);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [cachedShifts, setCachedShifts] = useState<ShiftHistoryItem[]>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_shifts');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [activeShift, setActiveShift] = useState<any>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_active_shift');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const activeShiftVersionRef = React.useRef<number | undefined>(undefined);

  useEffect(() => {
    const fetchActiveShift = async (useVersion = true) => {
      if (useVersion && document.visibilityState === 'hidden') return;
      try {
        const res = await api.getActiveShift(useVersion ? activeShiftVersionRef.current : undefined);
        if (res.unchanged) return;
        activeShiftVersionRef.current = res.version;
        setActiveShift(res.activeShift ?? null);
        sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(res.activeShift ?? null));
      } catch (err) {
        console.error('Failed to load active shift in admin', err);
      }
    };
    fetchActiveShift(false);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchActiveShift(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const selectTab = (tab: TabType) => {
    setActiveTabState(tab);
    setIsMobileSidebarOpen(false);
    localStorage.setItem('fb_admin_tab', tab);
    window.location.hash = `#/admin?tab=${tab}`;
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger tab shortcuts if typing in an input
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'F10' || e.key === 'Escape') {
        e.preventDefault();
        onBackToPOS();
      } else if (e.key === '1') {
        selectTab('overview');
      } else if (e.key === '2') {
        selectTab('orders');
      } else if (e.key === '3') {
        selectTab('staff');
      } else if (e.key === '4') {
        selectTab('inventory');
      } else if (e.key === '5') {
        selectTab('menu');
      } else if (e.key === '6') {
        selectTab('shifts');
      } else if (e.key === '7') {
        selectTab('coupons');
      } else if (e.key === '8') {
        selectTab('customers');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBackToPOS]);

  // Review Focus 4: Access Denied guard if non-admin attempts access
  if (!currentUser || currentUser.role !== 'SUPER_ADMIN') {
    return (
      <div className="h-screen w-screen bg-cafe-bg flex items-center justify-center p-4 select-none">
        <div className="max-w-sm w-full p-6 rounded-2xl border border-red-200 bg-cafe-surface text-center space-y-4 shadow-lg">
          <div className="w-11 h-11 mx-auto rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
            <ShieldAlert size={22} />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-black tracking-tight text-cafe-black">Access Denied</h2>
            <p className="text-xs text-cafe-grey">Admin privileges required.</p>
          </div>
          <button
            onClick={onBackToPOS}
            className="h-9 px-5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold transition-colors cursor-pointer"
          >
            Back to POS
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: TabType; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'orders', label: 'Orders' },
    { id: 'staff', label: 'Staff' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'vendors', label: 'Vendors' },
    { id: 'vendor-payments', label: 'Vendor Payments' },
    { id: 'menu', label: 'Menu' },
    { id: 'shifts', label: 'Shifts' },
    { id: 'coupons', label: 'Coupons' },
    { id: 'customers', label: 'Customers' },
    { id: 'website', label: 'Website' },
    { id: 'brew-buddy', label: 'Brew Buddy' },
    { id: 'backup', label: 'Backup' },
  ];

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-cafe-bg text-cafe-black select-none overflow-hidden font-sans relative">
      {/* Background Watermark Logo */}
      <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden">
        <img
          src="./logo.png"
          alt="Fizz & Brew Watermark"
          className="w-[450px] sm:w-[600px] md:w-[750px] lg:w-[850px] max-w-[85vw] max-h-[85vh] object-contain opacity-45 select-none mix-blend-multiply transition-opacity"
        />
      </div>

      {/* Top Navigation */}
      <div className="relative z-10">
        <Navbar
          cashierName={activeShift ? activeShift.cashier : currentUser.name}
          cashierUsername={activeShift?.cashierUsername}
          shiftStatus={activeShift ? 'OPEN' : 'CLOSED'}
          shiftStartTime={activeShift?.startTime}
          shiftTotalSales={activeShift?.totalSales || 0}
          shiftOrdersCount={activeShift?.ordersCount || 0}
          expectedCash={activeShift?.expectedCash || 0}
          userRole={currentUser.role}
          currentView="ADMIN"
          onToggleView={onBackToPOS}
          onToggleAdminSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          onLogout={onLogout}
        />
      </div>

      {/* Responsive Body: Persistent Left Sidebar (md+) + Slide-over Drawer (<md) + Main Content */}
      <div className="relative z-10 flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop Left Sidebar */}
        <aside
          aria-label="Admin Sidebar"
          className="hidden md:flex md:w-52 lg:w-56 shrink-0 border-r border-cafe-border/80 bg-cafe-surface/95 backdrop-blur-md p-3 flex-col gap-1 overflow-y-auto"
        >
          <div className="flex-1 flex flex-col gap-0.5">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => selectTab(tab.id)}
                  className={`w-full h-9 px-3 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer text-left ${
                    isActive
                      ? 'bg-cafe-black text-cafe-bg shadow-sm'
                      : 'text-cafe-grey hover:bg-cafe-bg/70 hover:text-cafe-black'
                  }`}
                >
                  <span className="truncate tracking-tight">{tab.label}</span>
                  {tab.id === 'brew-buddy' && <NewBadge />}
                </button>
              );
            })}
          </div>

          {/* Logged-in Admin Info Footer */}
          <div className="mt-auto pt-3 border-t border-cafe-border/70">
            <div className="px-2.5 py-2 rounded-xl bg-cafe-bg/55 border border-cafe-border/80 flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-cafe-black text-cafe-bg flex items-center justify-center text-[11px] font-black shrink-0">
                {(currentUser.name || 'A').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-bold text-cafe-black truncate">{currentUser.name}</div>
                <div className="text-[10px] font-mono text-cafe-grey truncate">@{currentUser.username}</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile Slide-Over Sidebar Drawer (< md) */}
        {isMobileSidebarOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
            <aside
              aria-label="Mobile Admin Sidebar"
              className="relative z-10 w-60 max-w-[80vw] h-full bg-cafe-surface border-r border-cafe-border p-3.5 flex flex-col gap-1 shadow-2xl overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-2.5 mb-1 border-b border-cafe-border/80">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-cafe-grey">
                  Menu
                </span>
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  aria-label="Close admin menu"
                  className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-black cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="flex-1 flex flex-col gap-0.5">
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => selectTab(tab.id)}
                      className={`w-full h-10 px-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer text-left ${
                        isActive
                          ? 'bg-cafe-black text-cafe-bg shadow-sm'
                          : 'text-cafe-grey hover:bg-cafe-bg/70 hover:text-cafe-black'
                      }`}
                    >
                      <span className="truncate tracking-tight">{tab.label}</span>
                      {tab.id === 'brew-buddy' && (
                        <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white leading-none shrink-0">
                          NEW
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Logged-in Admin Info Footer */}
              <div className="mt-auto pt-3 border-t border-cafe-border/70">
                <div className="px-2.5 py-2 rounded-xl bg-cafe-bg/55 border border-cafe-border/80 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-cafe-black text-cafe-bg flex items-center justify-center text-[11px] font-black shrink-0">
                    {(currentUser.name || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-bold text-cafe-black truncate">{currentUser.name}</div>
                    <div className="text-[10px] font-mono text-cafe-grey truncate">@{currentUser.username}</div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Main Tab Content Area */}
        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden p-3 pb-10 sm:p-5 sm:pb-6 lg:p-6">
          <div className="max-w-7xl w-full mx-auto space-y-4 sm:space-y-5">
            {/* Global Admin Search Bar */}
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cafe-grey" />
              <input
                type="text"
                value={globalSearch}
                onFocus={async () => {
                  if (cachedShifts.length === 0) {
                    try {
                      const data = await adminApi.getShiftHistory();
                      setCachedShifts(data.shifts);
                      sessionStorage.setItem('fb_cache_shifts', JSON.stringify(data.shifts));
                    } catch {
                      // ignore background fetch error
                    }
                  }
                }}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search sections or shifts..."
                className="w-full h-10 pl-9 pr-9 rounded-xl border border-cafe-border bg-cafe-surface/95 text-xs font-medium text-cafe-black placeholder:text-cafe-grey/70 focus:border-cafe-black focus:outline-hidden shadow-xs transition-colors"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  aria-label="Clear global search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-cafe-grey hover:text-cafe-black cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}

              {globalSearch.trim().length > 0 && (() => {
                const q = globalSearch.trim().toLowerCase();
                const matchedTabs = tabs.filter((t) => t.label.toLowerCase().includes(q));
                const matchedShifts = cachedShifts
                  .filter(
                    (s) =>
                      s.cashierName.toLowerCase().includes(q) ||
                      s.cashierUsername.toLowerCase().includes(q) ||
                      new Date(s.startTime).toLocaleDateString().toLowerCase().includes(q) ||
                      (s.variance !== null && String(Math.abs(s.variance)).includes(q))
                  )
                  .slice(0, 5);

                return (
                  <div className="absolute left-0 right-0 top-11 z-30 rounded-xl border border-cafe-border bg-cafe-surface shadow-xl p-1.5 space-y-0.5 max-h-72 overflow-y-auto">
                    {matchedTabs.length === 0 && matchedShifts.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-cafe-grey">No matches.</div>
                    ) : (
                      <>
                        {matchedTabs.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              selectTab(t.id);
                              setGlobalSearch('');
                            }}
                            className="w-full px-3 py-2 rounded-lg hover:bg-cafe-bg/70 text-left text-xs font-bold text-cafe-black flex items-center justify-between cursor-pointer transition-colors"
                          >
                            <span>{t.label}</span>
                            <span className="text-[10px] font-semibold text-cafe-grey uppercase tracking-wider">Tab</span>
                          </button>
                        ))}
                        {matchedShifts.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              selectTab('shifts');
                              setGlobalSearch('');
                            }}
                            className="w-full px-3 py-2.5 rounded-lg hover:bg-cafe-bg/70 text-left text-xs flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-colors"
                          >
                            <div>
                              <span className="font-bold text-cafe-black">{s.cashierName}</span>
                              <span className="text-cafe-grey ml-2 text-[11px] tabular-nums">
                                {new Date(s.startTime).toLocaleDateString()}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums text-[11px] font-bold text-cafe-black">
                              {s.variance !== null
                                ? s.variance < 0
                                  ? `-Rs. ${Math.abs(s.variance).toLocaleString()}`
                                  : s.variance > 0
                                  ? `+Rs. ${s.variance.toLocaleString()}`
                                  : 'Rs. 0'
                                : 'Active'}
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                );
              })()}
            </div>

            {activeTab === 'overview' && <OverviewTab onSelectTab={selectTab} />}
            {activeTab === 'orders' && <OrdersTab />}
            {activeTab === 'staff' && <StaffTab currentUserId={currentUser.userId} />}
            {activeTab === 'inventory' && <InventoryTab onOpenVendors={() => selectTab('vendors')} />}
            {activeTab === 'vendors' && <VendorsTab />}
            {activeTab === 'vendor-payments' && <VendorPaymentsTab />}
            {activeTab === 'menu' && <MenuTab />}
            {activeTab === 'shifts' && <ShiftsTab />}
            {activeTab === 'coupons' && <CouponsTab />}
            {activeTab === 'customers' && <CustomersTab />}
            {activeTab === 'website' && <WebsiteSettingsPanel />}
            {activeTab === 'brew-buddy' && <BrewBuddyAdminPanel />}
            {activeTab === 'backup' && <BackupSettingsPanel />}
          </div>
        </main>
      </div>
    </div>
  );
};
