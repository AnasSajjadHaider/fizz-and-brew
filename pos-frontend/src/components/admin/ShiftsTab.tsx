import React, { useEffect, useState } from 'react';
import { adminApi, ShiftHistoryItem } from '../../services/adminApi';
import { ShiftDetailModal } from './ShiftDetailModal';
import { Search, RefreshCw, Clock, Eye, Trash2, AlertTriangle, X } from 'lucide-react';

export const ShiftsTab: React.FC = () => {
  // SWR: Initialize instantly from cache
  const [shifts, setShifts] = useState<ShiftHistoryItem[]>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_shifts');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [minVariance, setMinVariance] = useState('');
  const [varianceType, setVarianceType] = useState<'ALL' | 'SHORT' | 'OVER'>('ALL');
  const [tolerance, setTolerance] = useState<number>(() => {
    const saved = Number(localStorage.getItem('fb_variance_tolerance'));
    return Number.isFinite(saved) && saved >= 0 ? saved : 10;
  });
  const [selectedShift, setSelectedShift] = useState<ShiftHistoryItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [shiftToDelete, setShiftToDelete] = useState<ShiftHistoryItem | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const fetchShifts = async (isManual = false) => {
    if (isManual) setLoading(true);
    setError('');
    try {
      const data = await adminApi.getShiftHistory();
      setShifts(data.shifts);
      sessionStorage.setItem('fb_cache_shifts', JSON.stringify(data.shifts));
    } catch (err: any) {
      setError(err.message || 'Failed to load shifts history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShifts();
  }, []);

  const handleOpenDetail = (shift: ShiftHistoryItem) => {
    setSelectedShift(shift);
    setIsModalOpen(true);
  };

  const handleOpenDelete = (shift: ShiftHistoryItem) => {
    setShiftToDelete(shift);
    setDeletePassword('');
    setDeleteError('');
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shiftToDelete || !deletePassword.trim() || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminApi.deleteShift(shiftToDelete.id, deletePassword);
      setShifts((prev) => {
        const next = prev.filter((item) => item.id !== shiftToDelete.id);
        sessionStorage.setItem('fb_cache_shifts', JSON.stringify(next));
        return next;
      });
      setShiftToDelete(null);
      setDeletePassword('');
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete shift');
    } finally {
      setDeleting(false);
    }
  };

  const parsedMinVariance = minVariance.trim() !== '' ? Number(minVariance) : null;

  const filteredShifts = shifts.filter((s) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.cashierName.toLowerCase().includes(q) ||
      s.cashierUsername.toLowerCase().includes(q) ||
      s.status.toLowerCase().includes(q) ||
      new Date(s.startTime).toLocaleDateString().toLowerCase().includes(q) ||
      (s.notes || '').toLowerCase().includes(q);

    if (!matchesSearch) return false;

    if (varianceType === 'SHORT' && !(s.variance !== null && s.variance < 0)) return false;
    if (varianceType === 'OVER' && !(s.variance !== null && s.variance > 0)) return false;

    if (parsedMinVariance !== null && Number.isFinite(parsedMinVariance) && parsedMinVariance > 0) {
      if (s.variance === null || Math.abs(s.variance) < parsedMinVariance) return false;
    }

    return true;
  });

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
        <div className="relative w-full lg:flex-1 lg:max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shifts..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <select
            value={varianceType}
            onChange={(e) => setVarianceType(e.target.value as 'ALL' | 'SHORT' | 'OVER')}
            aria-label="Filter by variance type"
            className="h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-semibold text-cafe-black focus:outline-hidden cursor-pointer"
          >
            <option value="ALL">All</option>
            <option value="SHORT">Short</option>
            <option value="OVER">Over</option>
          </select>

          <label className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-semibold text-cafe-grey">
            <span className="whitespace-nowrap">Min ≥</span>
            <input
              type="number"
              min="0"
              step="10"
              placeholder="0"
              value={minVariance}
              onChange={(e) => setMinVariance(e.target.value)}
              className="w-16 h-6 px-1.5 rounded-lg border border-cafe-border bg-cafe-bg/70 text-cafe-black font-mono tabular-nums font-bold text-xs text-center focus:outline-hidden"
            />
          </label>

          <label className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-semibold text-cafe-grey">
            <span className="whitespace-nowrap">Tol &lt;</span>
            <input
              type="number"
              min="0"
              step="1"
              value={tolerance}
              onChange={(e) => {
                const val = Math.max(0, Number(e.target.value) || 0);
                setTolerance(val);
                localStorage.setItem('fb_variance_tolerance', String(val));
              }}
              className="w-12 h-6 px-1.5 rounded-lg border border-cafe-border bg-cafe-bg/70 text-cafe-black font-mono tabular-nums font-bold text-xs text-center focus:outline-hidden"
            />
          </label>

          <button
            onClick={() => fetchShifts()}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Shifts: Mobile Vertical Cards (< md) + Desktop Table (md+) */}
      <div className="md:hidden space-y-2.5">
        {filteredShifts.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey font-medium">
            {loading ? 'Loading...' : 'No shifts.'}
          </div>
        ) : (
          filteredShifts.map((s) => {
            const isShort = s.variance !== null && s.variance < 0;
            const isOver = s.variance !== null && s.variance > 0;
            const isBalanced = s.variance !== null && s.variance === 0;
            const isWithinTolerance = s.variance !== null && Math.abs(s.variance) < tolerance;

            return (
              <div
                key={s.id}
                className="p-3.5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock size={14} className="text-cafe-grey shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-cafe-black truncate">{s.cashierName}</div>
                      <div className="text-[10px] text-cafe-grey font-mono">@{s.cashierUsername}</div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${s.status === 'OPEN'
                      ? 'bg-blue-100 text-blue-900 animate-pulse'
                      : 'bg-zinc-100 text-zinc-800'
                      }`}
                  >
                    {s.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-cafe-grey tabular-nums">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-widest block">Opened</span>
                    <span className="font-semibold text-cafe-black">
                      {new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>{' '}
                    <span className="text-[10px]">{new Date(s.startTime).toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-widest block">Closed</span>
                    {s.endTime ? (
                      <>
                        <span className="font-semibold text-cafe-black">
                          {new Date(s.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>{' '}
                        <span className="text-[10px]">{new Date(s.endTime).toLocaleDateString()}</span>
                      </>
                    ) : (
                      <span className="font-semibold text-cafe-black">Active</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-cafe-bg/40 p-2.5 rounded-xl border border-cafe-border/60">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Float</span>
                    <span className="font-mono tabular-nums font-medium">Rs. {s.openingFloat.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Cash</span>
                    <span className="font-mono tabular-nums font-medium text-green-700">Rs. {s.cashSales.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-cafe-grey block">Counted</span>
                    <span className="font-mono tabular-nums font-bold">
                      {s.countedCash !== null ? `Rs. ${s.countedCash.toLocaleString()}` : '---'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div>
                    {s.variance !== null ? (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-bold ${isBalanced
                          ? 'bg-green-100 text-green-800'
                          : isWithinTolerance
                            ? 'bg-zinc-100 text-zinc-700'
                            : isShort
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                      >
                        {isShort && `Short: -Rs. ${Math.abs(s.variance).toLocaleString()}`}
                        {isOver && `Over: +Rs. ${s.variance.toLocaleString()}`}
                        {isBalanced && 'Balanced: Rs. 0'}
                      </span>
                    ) : (
                      <span className="text-cafe-grey font-mono">---</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleOpenDetail(s)}
                      title="Audit"
                      aria-label="View Shift Audit"
                      className="w-9 h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Eye size={14} />
                    </button>
                    {s.status === 'CLOSED' && (
                      <button
                        onClick={() => handleOpenDelete(s)}
                        title="Delete Shift"
                        aria-label="Delete Shift"
                        className="w-9 h-9 rounded-xl border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Shifts Table (Desktop md+) */}
      <div className="hidden md:block rounded-2xl border border-cafe-border bg-cafe-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey font-bold uppercase tracking-widest text-[10px]">
                <th className="py-3 px-4">Cashier</th>
                <th className="py-3 px-4">Opened</th>
                <th className="py-3 px-4">Closed</th>
                <th className="py-3 px-4">Float</th>
                <th className="py-3 px-4">Cash</th>
                <th className="py-3 px-4">Counted</th>
                <th className="py-3 px-4">Variance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {filteredShifts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-cafe-grey font-medium">
                    {loading ? 'Loading...' : 'No shifts.'}
                  </td>
                </tr>
              ) : (
                filteredShifts.map((s) => {
                  const isShort = s.variance !== null && s.variance < 0;
                  const isOver = s.variance !== null && s.variance > 0;
                  const isBalanced = s.variance !== null && s.variance === 0;
                  const isWithinTolerance = s.variance !== null && Math.abs(s.variance) < tolerance;

                  return (
                    <tr key={s.id} className="hover:bg-cafe-bg/45 transition-colors">
                      <td className="py-3 px-4 font-bold text-cafe-black flex items-center gap-2">
                        <Clock size={13} className="text-cafe-grey shrink-0" />
                        <div>
                          <div>{s.cashierName}</div>
                          <div className="text-[10px] text-cafe-grey font-mono font-normal">@{s.cashierUsername}</div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-cafe-grey tabular-nums">
                        {new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        <div className="text-[10px]">{new Date(s.startTime).toLocaleDateString()}</div>
                      </td>
                      <td className="py-3 px-4 text-cafe-grey tabular-nums">
                        {s.endTime ? (
                          <>
                            {new Date(s.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            <div className="text-[10px]">{new Date(s.endTime).toLocaleDateString()}</div>
                          </>
                        ) : (
                          <span className="font-semibold text-cafe-black">Active</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-medium">
                        Rs. {s.openingFloat.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-medium text-green-700">
                        Rs. {s.cashSales.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-bold">
                        {s.countedCash !== null ? `Rs. ${s.countedCash.toLocaleString()}` : '---'}
                      </td>
                      <td className="py-3 px-4">
                        {/* Review Focus 5: Explicit Variance Formatting */}
                        {s.variance !== null ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums font-bold ${isBalanced
                              ? 'bg-green-100 text-green-800'
                              : isWithinTolerance
                                ? 'bg-zinc-100 text-zinc-700'
                                : isShort
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                          >
                            {isShort && `Short: -Rs. ${Math.abs(s.variance).toLocaleString()}`}
                            {isOver && `Over: +Rs. ${s.variance.toLocaleString()}`}
                            {isBalanced && 'Balanced: Rs. 0'}
                          </span>
                        ) : (
                          <span className="text-cafe-grey font-mono">---</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${s.status === 'OPEN'
                            ? 'bg-blue-100 text-blue-900 animate-pulse'
                            : 'bg-zinc-100 text-zinc-800'
                            }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenDetail(s)}
                            title="Audit"
                            aria-label="View Shift Audit"
                            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Eye size={13} />
                          </button>
                          {s.status === 'CLOSED' && (
                            <button
                              onClick={() => handleOpenDelete(s)}
                              title="Delete Shift"
                              aria-label="Delete Shift"
                              className="w-7 h-7 rounded-lg border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ShiftDetailModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        shift={selectedShift}
        tolerance={tolerance}
      />

      {shiftToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-cafe-border bg-cafe-bg shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-cafe-border bg-cafe-surface flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
                <Trash2 size={16} />
                <span>Delete Shift Record</span>
              </div>
              <button
                type="button"
                onClick={() => !deleting && setShiftToDelete(null)}
                className="w-7 h-7 rounded-lg hover:bg-cafe-bg inline-flex items-center justify-center text-cafe-grey cursor-pointer"
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleConfirmDelete} className="p-5 space-y-4">
              <div className="rounded-xl border border-cafe-border bg-cafe-surface/70 p-3 text-xs space-y-1">
                <div className="font-bold text-cafe-black">
                  {shiftToDelete.cashierName} <span className="font-mono text-cafe-grey font-normal">@{shiftToDelete.cashierUsername}</span>
                </div>
                <div className="text-cafe-grey">
                  Opened: {new Date(shiftToDelete.startTime).toLocaleString()}
                </div>
                <div className="flex items-center gap-4 pt-1 font-mono text-[11px]">
                  <span>Float: Rs. {shiftToDelete.openingFloat.toLocaleString()}</span>
                  <span>Cash: Rs. {shiftToDelete.cashSales.toLocaleString()}</span>
                </div>
              </div>

              {shiftToDelete.ordersCount > 0 ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    This shift has <strong>{shiftToDelete.ordersCount}</strong> paid order(s). Deleting removes this shift and its cash movements; orders stay preserved in Sales History.
                  </div>
                </div>
              ) : (
                <p className="text-xs text-cafe-grey">
                  This will permanently delete this closed shift and its cash movements.
                </p>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-cafe-grey mb-1.5">
                  Admin Password
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter Super Admin password"
                  autoFocus
                  required
                  className="w-full px-3 py-2 rounded-xl border border-cafe-border bg-cafe-surface text-xs focus:outline-none focus:border-cafe-black"
                />
              </div>

              {deleteError && (
                <div className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {deleteError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShiftToDelete(null)}
                  disabled={deleting}
                  className="px-4 py-2 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold hover:bg-cafe-bg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting || !deletePassword.trim()}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                >
                  {deleting ? 'Deleting...' : 'Delete Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

