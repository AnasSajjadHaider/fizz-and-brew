import React, { useEffect, useState } from 'react';
import { adminApi, StaffUser } from '../../services/adminApi';
import { AddStaffModal } from './AddStaffModal';
import { EditStaffModal } from './EditStaffModal';
import { UserPlus, Search, RefreshCw, Shield, CheckCircle2, XCircle, Edit2 } from 'lucide-react';

interface StaffTabProps {
  currentUserId?: string;
}

export const StaffTab: React.FC<StaffTabProps> = ({ currentUserId }) => {
  // SWR: Initialize instantly from cache
  const [users, setUsers] = useState<StaffUser[]>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_staff');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [error, setError] = useState('');

  const fetchUsers = async (isManual = false) => {
    if (isManual) setLoading(true);
    setError('');
    try {
      const data = await adminApi.getStaffUsers();
      setUsers(data.users);
      sessionStorage.setItem('fb_cache_staff', JSON.stringify(data.users));
    } catch (err: any) {
      setError(err.message || 'Failed to load staff list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleStatus = async (user: StaffUser) => {
    // Review Focus 1: Prevent admin from deactivating themselves
    if (user.id === currentUserId && user.isActive) {
      alert('You cannot deactivate your own active account.');
      return;
    }

    try {
      await adminApi.toggleUserStatus(user.id, !user.isActive);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, isActive: !u.isActive } : u))
      );
    } catch (err: any) {
      alert(err.message || 'Failed to update user status');
    }
  };

  const handleOpenEdit = (user: StaffUser) => {
    setEditingUser(user);
    setIsEditModalOpen(true);
  };

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative w-full sm:flex-1 sm:max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchUsers()}
            disabled={loading}
            className="flex-1 sm:flex-initial h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex-1 sm:flex-initial h-9 px-4 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <UserPlus size={14} />
            <span>Add Staff</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Staff: Mobile Vertical Cards (< md) + Desktop Table (md+) */}
      <div className="md:hidden space-y-2.5">
        {filteredUsers.length === 0 ? (
          <div className="p-10 rounded-2xl border border-cafe-border bg-cafe-surface text-center text-xs text-cafe-grey font-medium">
            {loading ? 'Loading...' : 'No staff.'}
          </div>
        ) : (
          filteredUsers.map((u) => {
            const isCurrent = u.id === currentUserId;
            return (
              <div
                key={u.id}
                className="p-3.5 rounded-2xl border border-cafe-border bg-cafe-surface shadow-xs space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-cafe-black truncate">{u.name}</span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-cafe-bg border border-cafe-border text-cafe-mocha shrink-0">
                          You
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-cafe-grey">@{u.username}</div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                      u.role === 'SUPER_ADMIN'
                        ? 'bg-purple-100 text-purple-900'
                        : u.role === 'COUNTER'
                        ? 'bg-blue-100 text-blue-900'
                        : u.role === 'BARISTA'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-zinc-100 text-zinc-900'
                    }`}
                  >
                    <Shield size={11} />
                    {u.role === 'SUPER_ADMIN'
                      ? 'Super Admin'
                      : u.role === 'COUNTER'
                      ? 'Cashier'
                      : u.role === 'BARISTA'
                      ? 'Barista'
                      : 'Waiter'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-cafe-border/60">
                  <div className="flex items-center gap-3">
                    {u.isActive ? (
                      <span className="inline-flex items-center gap-1 text-green-700 font-semibold">
                        <CheckCircle2 size={13} />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                        <XCircle size={13} />
                        Disabled
                      </span>
                    )}
                    <span className="text-[11px] text-cafe-grey tabular-nums">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEdit(u)}
                      title="Edit"
                      aria-label="Edit Staff"
                      className="w-9 h-9 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Edit2 size={14} />
                    </button>

                    <button
                      onClick={() => handleToggleStatus(u)}
                      disabled={isCurrent}
                      title={isCurrent ? 'Cannot deactivate self' : undefined}
                      className={`h-9 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        isCurrent
                          ? 'opacity-40 cursor-not-allowed border-cafe-border bg-cafe-bg'
                          : u.isActive
                          ? 'border-red-200 text-red-700 hover:bg-red-50'
                          : 'border-green-200 text-green-700 hover:bg-green-50'
                      }`}
                    >
                      {u.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Staff Table (Desktop md+) */}
      <div className="hidden md:block rounded-2xl border border-cafe-border bg-cafe-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cafe-border bg-cafe-bg/50 text-cafe-grey font-bold uppercase tracking-widest text-[10px]">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Username</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe-border/80">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-cafe-grey font-medium">
                    {loading ? 'Loading...' : 'No staff.'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isCurrent = u.id === currentUserId;
                  return (
                    <tr key={u.id} className="hover:bg-cafe-bg/45 transition-colors">
                      <td className="py-3 px-4 font-bold text-cafe-black flex items-center gap-2">
                        <span>{u.name}</span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-cafe-bg border border-cafe-border text-cafe-mocha">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-cafe-grey">@{u.username}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            u.role === 'SUPER_ADMIN'
                              ? 'bg-purple-100 text-purple-900'
                              : u.role === 'COUNTER'
                              ? 'bg-blue-100 text-blue-900'
                              : u.role === 'BARISTA'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-zinc-100 text-zinc-900'
                          }`}
                        >
                          <Shield size={11} />
                          {u.role === 'SUPER_ADMIN'
                            ? 'Super Admin'
                            : u.role === 'COUNTER'
                            ? 'Cashier'
                            : u.role === 'BARISTA'
                            ? 'Barista'
                            : 'Waiter'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-cafe-grey tabular-nums">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        {u.isActive ? (
                          <span className="inline-flex items-center gap-1 text-green-700 font-semibold">
                            <CheckCircle2 size={13} />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                            <XCircle size={13} />
                            Disabled
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEdit(u)}
                            title="Edit"
                            aria-label="Edit Staff"
                            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Edit2 size={13} />
                          </button>

                          <button
                            onClick={() => handleToggleStatus(u)}
                            disabled={isCurrent}
                            title={isCurrent ? 'Cannot deactivate self' : undefined}
                            className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                              isCurrent
                                ? 'opacity-40 cursor-not-allowed border-cafe-border bg-cafe-bg'
                                : u.isActive
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-green-200 text-green-700 hover:bg-green-50'
                            }`}
                          >
                            {u.isActive ? 'Disable' : 'Enable'}
                          </button>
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

      <AddStaffModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onUserAdded={(newUser) => {
          setUsers((prev) => [...prev, newUser]);
        }}
      />

      <EditStaffModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        user={editingUser}
        currentUserId={currentUserId}
        onUserUpdated={(updatedUser) => {
          setUsers((prev) =>
            prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
          );
        }}
      />
    </div>
  );
};
