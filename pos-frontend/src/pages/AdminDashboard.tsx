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
import { api } from '../services/api';
import {
  LayoutDashboard,
  ReceiptText,
  Users,
  UserCheck,
  Layers,
  ShoppingBag,
  Clock,
  Tag,
  ShieldAlert,
} from 'lucide-react';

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

type TabType = 'overview' | 'orders' | 'staff' | 'inventory' | 'menu' | 'shifts' | 'coupons' | 'customers';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  onBackToPOS,
  onLogout,
}) => {
  // Read initial tab from URL hash or localStorage so refresh stays on the exact tab
  const getInitialTab = (): TabType => {
    const hash = window.location.hash;
    const match = hash.match(/tab=([a-z]+)/);
    const validTabs: TabType[] = ['overview', 'orders', 'staff', 'inventory', 'menu', 'shifts', 'coupons', 'customers'];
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
  const [activeShift, setActiveShift] = useState<any>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_active_shift');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const fetchActiveShift = async () => {
      try {
        const res = await api.getActiveShift();
        setActiveShift(res.activeShift);
        sessionStorage.setItem('fb_cache_active_shift', JSON.stringify(res.activeShift));
      } catch (err) {
        console.error('Failed to load active shift in admin', err);
      }
    };
    fetchActiveShift();
    const interval = setInterval(fetchActiveShift, 15000);
    return () => clearInterval(interval);
  }, []);

  const selectTab = (tab: TabType) => {
    setActiveTabState(tab);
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
        <div className="max-w-md w-full p-6 rounded-xl border border-red-300 bg-red-50 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-red-100 flex items-center justify-center text-red-600">
            <ShieldAlert size={26} />
          </div>
          <h2 className="text-lg font-black text-red-950">Access Denied</h2>
          <p className="text-xs text-red-800 leading-relaxed">
            The Super Admin management portal requires administrative privileges. You are currently logged in as a non-administrative account.
          </p>
          <button
            onClick={onBackToPOS}
            className="h-9 px-5 rounded bg-cafe-black text-cafe-bg hover:bg-zinc-800 text-xs font-bold transition-colors cursor-pointer"
          >
            Return to POS Counter
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: TabType; label: string; icon: React.ReactNode; shortcut: string }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={15} />, shortcut: '1' },
    { id: 'orders', label: 'Orders', icon: <ReceiptText size={15} />, shortcut: '2' },
    { id: 'staff', label: 'Staff Roster', icon: <Users size={15} />, shortcut: '3' },
    { id: 'inventory', label: 'Live Stock', icon: <Layers size={15} />, shortcut: '4' },
    { id: 'menu', label: 'Catalog & Out of Stock', icon: <ShoppingBag size={15} />, shortcut: '5' },
    { id: 'shifts', label: 'Shift Accounting', icon: <Clock size={15} />, shortcut: '6' },
    { id: 'coupons', label: 'Coupons', icon: <Tag size={15} />, shortcut: '7' },
    { id: 'customers', label: 'Customers', icon: <UserCheck size={15} />, shortcut: '8' },
  ];

  return (
    <div className="h-screen w-screen flex flex-col bg-cafe-bg text-cafe-black select-none overflow-hidden font-sans">
      {/* Top Navigation */}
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
        onLogout={onLogout}
      />

      {/* Subheader / Tabs Header */}
      <div className="border-b border-cafe-border bg-cafe-surface px-4 py-2 flex items-center justify-between shrink-0">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              className={`h-9 px-3 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-cafe-black text-cafe-bg shadow-xs'
                  : 'text-cafe-grey hover:bg-cafe-hover hover:text-cafe-black'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1 py-0.2 rounded font-mono ${
                  activeTab === tab.id ? 'bg-zinc-800 text-zinc-300' : 'bg-cafe-bg text-cafe-grey'
                }`}
              >
                {tab.shortcut}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Tab Content Area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-7xl w-full mx-auto">
        {activeTab === 'overview' && <OverviewTab onSelectTab={selectTab} />}
        {activeTab === 'orders' && <OrdersTab />}
        {activeTab === 'staff' && <StaffTab currentUserId={currentUser.userId} />}
        {activeTab === 'inventory' && <InventoryTab />}
        {activeTab === 'menu' && <MenuTab />}
        {activeTab === 'shifts' && <ShiftsTab />}
        {activeTab === 'coupons' && <CouponsTab />}
        {activeTab === 'customers' && <CustomersTab />}
      </main>
    </div>
  );
};
