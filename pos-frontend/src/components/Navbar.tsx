import React, { useEffect } from 'react';
import {
  User,
  Clock,
  AlertCircle,
  LogOut,
  Menu,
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
  onToggleAdminSidebar?: () => void;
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
  onToggleAdminSidebar,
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
    <header className="h-14 border-b border-cafe-border/80 bg-cafe-surface/90 backdrop-blur-md px-2.5 sm:px-4 flex items-center justify-between gap-2 shrink-0 select-none overflow-hidden">
      {/* Left: Mobile Admin Hamburger + Brand + Live Clock */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
        {currentView === 'ADMIN' && onToggleAdminSidebar && (
          <button
            type="button"
            onClick={onToggleAdminSidebar}
            aria-label="Open admin menu"
            className="md:hidden h-9 w-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-black cursor-pointer shrink-0 transition-colors"
          >
            <Menu size={16} />
          </button>
        )}
        <img
          src="/logo.png"
          alt="Fizz & Brew Logo"
          className="w-8 h-8 rounded-xl object-contain bg-white border border-cafe-border shadow-2xs shrink-0"
        />
        <div className="min-w-0">
          <span className="font-black text-sm sm:text-base tracking-tight block leading-tight text-cafe-black truncate">Fizz & Brew</span>
          <span className="text-[9px] text-cafe-grey font-bold uppercase tracking-widest hidden sm:block">
            The Spot For Chill
          </span>
        </div>

        {/* Live System Clock */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-cafe-border/80 bg-cafe-bg/60 text-xs font-mono tabular-nums font-bold text-cafe-black ml-1">
          <Clock size={12} className="text-cafe-grey" />
          <span>{time}</span>
          <span className="text-[10px] text-cafe-grey font-sans font-medium hidden md:inline">
            · {date}
          </span>
        </div>
      </div>

      {/* Center Shortcuts Badge Bar (only on POS view) */}
      {currentView === 'POS' ? (
        <div className="hidden md:flex items-center gap-1.5 text-[11px] text-cafe-grey">
          <span className="px-2 py-1 rounded-lg bg-cafe-bg/60 border border-cafe-border/80 font-mono">F2 Shift</span>
          <span className="px-2 py-1 rounded-lg bg-cafe-bg/60 border border-cafe-border/80 font-mono">F4 Customer</span>
          <span className="px-2 py-1 rounded-lg bg-cafe-bg/60 border border-cafe-border/80 font-mono">F9 KOT</span>
          <span className="px-2 py-1 rounded-lg bg-cafe-bg/60 border border-cafe-border/80 font-mono">F12 Pay</span>
          {userRole === 'SUPER_ADMIN' && (
            <span className="px-2 py-1 rounded-lg bg-cafe-bg/60 border border-cafe-border/80 font-mono font-bold text-cafe-black">
              F10 Admin
            </span>
          )}
        </div>
      ) : (
        <div className="hidden md:flex items-center gap-2 text-[10px] text-cafe-grey">
          <span className="px-2.5 py-1 rounded-lg bg-cafe-black text-cafe-bg font-extrabold uppercase tracking-widest">
            ADMIN
          </span>
        </div>
      )}

      {/* Right Controls & Shift Live Telemetry */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {lowStockCount > 0 && (
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 text-xs font-bold tabular-nums">
            <AlertCircle size={13} className="text-amber-600" />
            <span>Low ({lowStockCount})</span>
          </div>
        )}

        {/* View Switcher for Super Admin */}
        {userRole === 'SUPER_ADMIN' && onToggleView && (
          <button
            onClick={onToggleView}
            title="F10"
            className="h-9 px-2.5 sm:px-3 rounded-xl border border-cafe-black bg-cafe-surface hover:bg-cafe-black hover:text-cafe-bg text-xs font-bold flex items-center transition-colors cursor-pointer whitespace-nowrap"
          >
            {currentView === 'ADMIN' ? 'POS' : 'Admin'}
          </button>
        )}

        {currentView === 'POS' && onOpenCustomerModal && (
          <button
            onClick={onOpenCustomerModal}
            className="h-9 px-3 border border-cafe-border rounded-xl bg-cafe-bg/60 hover:bg-cafe-hover text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <User size={13} />
            <span>Customer</span>
          </button>
        )}

        {/* Live Active Shift Telemetry Pill */}
        {isOpen ? (
          <button
            onClick={onOpenShiftModal}
            title="F2"
            className="h-9 px-2 sm:px-3 rounded-xl border border-cafe-black/80 bg-cafe-surface hover:bg-cafe-bg/70 text-xs flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer max-w-[165px] sm:max-w-none"
          >
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0"></span>
            <div className="text-left leading-tight min-w-0">
              <div className="flex items-center gap-1 sm:gap-1.5">
                {currentView === 'ADMIN' ? (
                  <span className="font-extrabold text-cafe-black truncate max-w-[70px] sm:max-w-none">
                    {cashierName}
                  </span>
                ) : (
                  <span className="font-extrabold text-cafe-black truncate max-w-[70px] sm:max-w-none">{cashierName}</span>
                )}
                <span
                  className={`font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.2 rounded-md border shrink-0 ${timerDetails.isStale
                    ? 'text-red-700 bg-red-50 border-red-200'
                    : timerDetails.isExtended
                      ? 'text-amber-800 bg-amber-50 border-amber-200'
                      : 'text-green-700 bg-green-50 border-green-200'
                    }`}
                >
                  {elapsedShiftTime}
                </span>
              </div>
              <div className="text-[10px] text-cafe-grey font-mono tabular-nums flex items-center gap-1 sm:gap-1.5 truncate">
                <span>Rs. {shiftTotalSales.toLocaleString()}</span>
                <span>·</span>
                <span>{shiftOrdersCount}</span>
              </div>
            </div>
          </button>
        ) : (
          <button
            onClick={onOpenShiftModal}
            title="F2"
            className="h-9 px-2 sm:px-3 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
            <span>Closed (F2)</span>
          </button>
        )}

        {onLogout && (
          <button
            onClick={onLogout}
            title="Sign Out"
            className="h-9 w-9 rounded-xl border border-cafe-border bg-cafe-bg/60 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer transition-colors"
          >
            <LogOut size={14} />
          </button>
        )}
      </div>
    </header>
  );
};
