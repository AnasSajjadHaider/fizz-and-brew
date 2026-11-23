import React, { useEffect } from 'react';
import {
  User,
  Clock,
  AlertCircle,
  LogOut,
  LayoutDashboard,
  ShoppingCart,
} from 'lucide-react';
import { useLiveClock, useShiftTimerDetails } from '../hooks/useShiftTimer';

interface NavbarProps {
  cashierName?: string;
  cashierUsername?: string;
  shiftStatus?: string;
  shiftStartTime?: string | null;
  shiftTotalSales?: number;
  shiftOrdersCount?: number;
  expectedCash?: number;
  lowStockCount?: number;
  userRole?: string;
  currentView?: 'POS' | 'ADMIN';
  onToggleView?: () => void;
  onOpenShiftModal?: () => void;
  onOpenCustomerModal?: () => void;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  cashierName = 'Cashier',
  shiftStatus = 'CLOSED',
  shiftStartTime = null,
  shiftTotalSales = 0,
  shiftOrdersCount = 0,
  lowStockCount = 0,
  userRole = 'COUNTER',
  currentView = 'POS',
  onToggleView,
  onOpenShiftModal,
  onOpenCustomerModal,
  onLogout,
}) => {
  const { time, date } = useLiveClock();
  const timerDetails = useShiftTimerDetails(shiftStatus === 'OPEN' ? shiftStartTime : null);
  const elapsedShiftTime = timerDetails.elapsed;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F10' && userRole === 'SUPER_ADMIN' && onToggleView) {
        e.preventDefault();
        onToggleView();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [userRole, onToggleView]);

  const isOpen = shiftStatus === 'OPEN';

  return (
    <header className="h-14 border-b border-cafe-border bg-cafe-bg px-4 flex items-center justify-between shrink-0 select-none">
      {/* Left: Brand + Live Clock */}
      <div className="flex items-center gap-3">
        <img
          src="/logo.png"
          alt="Fizz & Brew Logo"
          className="w-8 h-8 rounded-full object-contain bg-white border border-cafe-border shadow-xs"
        />
        <div>
          <span className="font-extrabold text-lg tracking-tight block leading-tight">Fizz & Brew</span>
          <span className="text-[10px] text-cafe-grey font-medium uppercase tracking-widest hidden sm:block">
            The Spot For Chill
          </span>
        </div>

        {/* Live System Clock */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-cafe-border bg-cafe-surface text-xs font-mono font-bold text-cafe-black shadow-xs ml-1">
          <Clock size={13} className="text-cafe-grey" />
          <span>{time}</span>
          <span className="text-[10px] text-cafe-grey font-sans font-normal hidden md:inline">
            • {date}
          </span>
        </div>
      </div>

      {/* Center Shortcuts Badge Bar (only on POS view) */}
      {currentView === 'POS' ? (
        <div className="hidden md:flex items-center gap-2 text-xs text-cafe-grey">
          <span className="px-2 py-1 rounded bg-cafe-surface border border-cafe-border font-mono">F2 Shift</span>
          <span className="px-2 py-1 rounded bg-cafe-surface border border-cafe-border font-mono">F4 Customer</span>
          <span className="px-2 py-1 rounded bg-cafe-surface border border-cafe-border font-mono">F9 KOT</span>
          <span className="px-2 py-1 rounded bg-cafe-surface border border-cafe-border font-mono">F12 Pay</span>
          {userRole === 'SUPER_ADMIN' && (
            <span className="px-2 py-1 rounded bg-cafe-surface border border-cafe-border font-mono font-bold text-cafe-black">
              F10 Admin
            </span>
          )}
        </div>
      ) : (
        <div className="hidden md:flex items-center gap-2 text-xs text-cafe-grey">
          <span className="px-2.5 py-1 rounded bg-cafe-black text-cafe-bg font-semibold">
            SUPER ADMIN CONSOLE
          </span>
          <span className="px-2 py-1 rounded bg-cafe-surface border border-cafe-border font-mono">
            F10 POS Counter
          </span>
        </div>
      )}

      {/* Right Controls & Shift Live Telemetry */}
      <div className="flex items-center gap-2.5">
        {lowStockCount > 0 && (
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded border border-amber-500 bg-amber-50 text-amber-900 text-xs font-bold">
            <AlertCircle size={14} className="text-amber-600" />
            <span>Low Stock ({lowStockCount})</span>
          </div>
        )}

        {/* View Switcher for Super Admin */}
        {userRole === 'SUPER_ADMIN' && onToggleView && (
          <button
            onClick={onToggleView}
            title="Toggle between POS and Admin Dashboard (F10)"
            className="h-9 px-3 rounded border border-cafe-black bg-cafe-surface hover:bg-cafe-black hover:text-cafe-bg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {currentView === 'ADMIN' ? (
              <>
                <ShoppingCart size={14} />
                <span>POS Counter</span>
              </>
            ) : (
              <>
                <LayoutDashboard size={14} />
                <span>Admin Panel</span>
              </>
            )}
          </button>
        )}

        {currentView === 'POS' && onOpenCustomerModal && (
          <button
            onClick={onOpenCustomerModal}
            className="h-9 px-3 border border-cafe-border rounded bg-cafe-surface hover:bg-cafe-hover text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <User size={14} />
            <span>Customer</span>
          </button>
        )}

        {/* Live Active Shift Telemetry Pill */}
        {isOpen ? (
          <button
            onClick={onOpenShiftModal}
            title="Shift Register is OPEN. Click to record petty cash or close shift (F2)"
            className="h-9 px-3 rounded-lg border border-cafe-black bg-cafe-surface hover:bg-cafe-hover text-xs flex items-center gap-2 transition-all cursor-pointer shadow-xs"
          >
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0"></span>
            <div className="text-left leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-cafe-black">{cashierName}</span>
                <span
                  className={`font-mono text-[11px] font-bold px-1 py-0.2 rounded border ${
                    timerDetails.isStale
                      ? 'text-red-700 bg-red-50 border-red-200'
                      : timerDetails.isExtended
                      ? 'text-amber-800 bg-amber-50 border-amber-200'
                      : 'text-green-700 bg-green-50 border-green-200'
                  }`}
                >
                  {elapsedShiftTime}
                </span>
              </div>
              <div className="text-[10px] text-cafe-grey font-mono flex items-center gap-1.5">
                <span>Rs. {shiftTotalSales.toLocaleString()} sales</span>
                <span>•</span>
                <span>{shiftOrdersCount} order{shiftOrdersCount === 1 ? '' : 's'}</span>
              </div>
            </div>
          </button>
        ) : (
          <button
            onClick={onOpenShiftModal}
            title="Shift Register is CLOSED. Click to open float (F2)"
            className="h-9 px-3 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
            <span>Shift Closed (F2 Open)</span>
          </button>
        )}

        {onLogout && (
          <button
            onClick={onLogout}
            title="Sign Out"
            className="h-9 w-9 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
          >
            <LogOut size={15} />
          </button>
        )}
      </div>
    </header>
  );
};
