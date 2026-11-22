import React, { useEffect, useState } from 'react';
import { adminApi, ShiftHistoryItem } from '../../services/adminApi';
import { ShiftDetailModal } from './ShiftDetailModal';
import { Search, RefreshCw, Clock, Eye } from 'lucide-react';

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
  const [selectedShift, setSelectedShift] = useState<ShiftHistoryItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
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

  const filteredShifts = shifts.filter(
    (s) =>
      s.cashierName.toLowerCase().includes(search.toLowerCase()) ||
      s.cashierUsername.toLowerCase().includes(search.toLowerCase()) ||
      s.status.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search cashier or status..."
            className="w-full h-9 pl-9 pr-3 rounded border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
          />
        </div>

        <button
          onClick={() => fetchShifts()}
          disabled={loading}
          className="h-9 px-3 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center gap-1.5 cursor-pointer ml-auto"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Shifts Table */}
      <div className="rounded-xl border border-cafe-border bg-cafe-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/60 text-cafe-grey font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Cashier</th>
                <th className="py-3 px-4">Opened</th>
                <th className="py-3 px-4">Closed</th>
                <th className="py-3 px-4">Opening Float</th>
                <th className="py-3 px-4">Cash Sales</th>
                <th className="py-3 px-4">Counted Cash</th>
                <th className="py-3 px-4">Variance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border">
              {filteredShifts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-cafe-grey font-medium">
                    {loading ? 'Retrieving shift history...' : 'No shift records found.'}
                  </td>
                </tr>
              ) : (
                filteredShifts.map((s) => {
                  const isShort = s.variance !== null && s.variance < 0;
                  const isOver = s.variance !== null && s.variance > 0;
                  const isBalanced = s.variance !== null && s.variance === 0;

                  return (
                    <tr key={s.id} className="hover:bg-cafe-bg/40 transition-colors">
                      <td className="py-3 px-4 font-bold flex items-center gap-2">
                        <Clock size={13} className="text-cafe-grey" />
                        <div>
                          <div>{s.cashierName}</div>
                          <div className="text-[10px] text-cafe-grey font-mono font-normal">@{s.cashierUsername}</div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-cafe-grey">
                        {new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        <div className="text-[10px]">{new Date(s.startTime).toLocaleDateString()}</div>
                      </td>
                      <td className="py-3 px-4 text-cafe-grey">
                        {s.endTime ? (
                          <>
                            {new Date(s.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            <div className="text-[10px]">{new Date(s.endTime).toLocaleDateString()}</div>
                          </>
                        ) : (
                          <span className="font-semibold text-cafe-black">Active</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium">
                        Rs. {s.openingFloat.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-green-700">
                        Rs. {s.cashSales.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        {s.countedCash !== null ? `Rs. ${s.countedCash.toLocaleString()}` : '---'}
                      </td>
                      <td className="py-3 px-4">
                        {/* Review Focus 5: Explicit Variance Formatting */}
                        {s.variance !== null ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                              isShort
                                ? 'bg-red-100 text-red-800'
                                : isOver
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-green-100 text-green-800'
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
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.status === 'OPEN'
                              ? 'bg-blue-100 text-blue-900 animate-pulse'
                              : 'bg-zinc-100 text-zinc-800'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleOpenDetail(s)}
                          className="h-7 px-2.5 rounded border border-cafe-border bg-cafe-surface hover:bg-cafe-black hover:text-cafe-bg text-[11px] font-semibold flex items-center gap-1 ml-auto transition-colors cursor-pointer"
                        >
                          <Eye size={12} />
                          <span>View</span>
                        </button>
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
      />
    </div>
  );
};

