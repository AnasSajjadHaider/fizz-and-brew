import React, { useState, useEffect } from 'react';
import { X, Plus, Edit2, Trash2, Check, LayoutGrid, Armchair } from 'lucide-react';
import { adminApi } from '../../services/adminApi';

interface ManageTablesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface TableItem {
  id: string;
  name: string;
  label: string;
  capacity: number;
  sortOrder: number;
}

export const ManageTablesModal: React.FC<ManageTablesModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [tables, setTables] = useState<TableItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Editing or Creating State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [capacity, setCapacity] = useState<number>(4);
  const [saving, setSaving] = useState(false);

  const fetchTables = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getTables();
      setTables(res.tables || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load tables');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTables();
      resetForm();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setLabel('');
    setCapacity(4);
    setError('');
  };

  const handleEditClick = (t: TableItem) => {
    setEditingId(t.id);
    setName(t.name);
    setLabel(t.label);
    setCapacity(t.capacity || 4);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Table code/name is required');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await adminApi.updateTable(editingId, {
          name: name.trim(),
          label: label.trim() || undefined,
          capacity: Number(capacity) || 4,
        });
      } else {
        await adminApi.createTable({
          name: name.trim(),
          label: label.trim() || undefined,
          capacity: Number(capacity) || 4,
        });
      }
      resetForm();
      await fetchTables();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Failed to save table');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, tableName: string) => {
    if (!window.confirm(`Delete table "${tableName}"?`)) return;
    try {
      await adminApi.deleteTable(id);
      await fetchTables();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      alert(err.message || 'Failed to delete table');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-cafe-border bg-[#FAF7F4] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-cafe-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cafe-bg flex items-center justify-center text-cafe-black">
              <LayoutGrid size={17} />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-cafe-black">Dining Tables</h3>
              <p className="text-[11px] text-cafe-grey">Manage table numbers and seating zones</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-cafe-bg hover:bg-cafe-hover text-cafe-grey hover:text-cafe-black flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Quick Add / Edit Table Form */}
          <form
            onSubmit={handleSave}
            className="p-3.5 bg-white rounded-xl border border-cafe-border shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cafe-grey">
                {editingId ? 'Edit Table' : 'Add New Table'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[10px] font-semibold text-zinc-500 hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-4">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Code (e.g. T-07)"
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border text-xs font-bold uppercase focus:ring-1 focus:ring-cafe-black focus:outline-none"
                  required
                />
              </div>
              <div className="col-span-5">
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Label (e.g. T-07 Rooftop)"
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border text-xs font-medium focus:ring-1 focus:ring-cafe-black focus:outline-none"
                />
              </div>
              <div className="col-span-3">
                <input
                  type="number"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  placeholder="Seats"
                  min={1}
                  className="w-full h-9 px-2.5 rounded-lg border border-cafe-border text-xs font-semibold focus:ring-1 focus:ring-cafe-black focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-8 rounded-lg bg-cafe-black text-white hover:opacity-95 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all active:scale-98 disabled:opacity-50"
            >
              {saving ? (
                <span>Saving...</span>
              ) : editingId ? (
                <>
                  <Check size={13} />
                  <span>Update Table</span>
                </>
              ) : (
                <>
                  <Plus size={13} />
                  <span>Add Table</span>
                </>
              )}
            </button>
          </form>

          {/* Tables List */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cafe-grey block px-1">
              Active Tables ({tables.length})
            </span>

            {loading ? (
              <div className="py-8 text-center text-xs text-cafe-grey">Loading tables...</div>
            ) : tables.length === 0 ? (
              <div className="py-8 text-center text-xs text-cafe-grey bg-white rounded-xl border border-cafe-border">
                No tables configured yet.
              </div>
            ) : (
              tables.map((t) => (
                <div
                  key={t.id}
                  className={`p-3 rounded-xl border bg-white flex items-center justify-between gap-3 shadow-2xs transition-all ${
                    editingId === t.id ? 'border-cafe-black ring-1 ring-cafe-black' : 'border-cafe-border'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-cafe-bg border border-cafe-border flex items-center justify-center text-cafe-mocha font-bold text-xs shrink-0">
                      {t.name}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs text-cafe-black truncate">{t.label || t.name}</h4>
                      <div className="flex items-center gap-1 text-[10px] text-cafe-grey">
                        <Armchair size={11} />
                        <span>{t.capacity} Seats</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditClick(t)}
                      className="w-7 h-7 rounded-lg hover:bg-cafe-bg text-cafe-grey hover:text-cafe-black flex items-center justify-center cursor-pointer transition-colors"
                      title="Edit table"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id, t.label || t.name)}
                      className="w-7 h-7 rounded-lg hover:bg-red-50 text-cafe-grey hover:text-red-600 flex items-center justify-center cursor-pointer transition-colors"
                      title="Delete table"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-white border-t border-cafe-border flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg hover:bg-cafe-hover text-xs font-bold text-cafe-black transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

