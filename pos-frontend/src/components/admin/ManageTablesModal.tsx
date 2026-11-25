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
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-cafe-border bg-cafe-surface shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-cafe-border/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <LayoutGrid size={15} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">Tables</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-cafe-grey hover:text-cafe-black flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="p-2.5 rounded-xl border border-red-200 bg-red-50 text-red-800 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Quick Add / Edit Table Form */}
          <form
            onSubmit={handleSave}
            className="p-3.5 bg-cafe-bg/45 rounded-xl border border-cafe-border/80 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey">
                {editingId ? 'Edit Table' : 'Add Table'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[10px] font-semibold text-cafe-grey hover:text-cafe-black cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-4">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="T-07"
                  className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-bold uppercase focus:border-cafe-black focus:outline-hidden"
                  required
                />
              </div>
              <div className="col-span-5">
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Label"
                  className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
                />
              </div>
              <div className="col-span-3">
                <input
                  type="number"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  placeholder="Seats"
                  min={1}
                  className="w-full h-9 px-2.5 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-mono tabular-nums font-semibold focus:border-cafe-black focus:outline-hidden"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-8 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
            >
              {saving ? (
                <span>...</span>
              ) : editingId ? (
                <>
                  <Check size={13} />
                  <span>Update</span>
                </>
              ) : (
                <>
                  <Plus size={13} />
                  <span>Add</span>
                </>
              )}
            </button>
          </form>

          {/* Tables List */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block px-1 tabular-nums">
              Tables ({tables.length})
            </span>

            {loading ? (
              <div className="py-8 text-center text-xs text-cafe-grey">Loading...</div>
            ) : tables.length === 0 ? (
              <div className="py-8 text-center text-xs text-cafe-grey bg-cafe-bg/30 rounded-xl border border-cafe-border">
                No tables.
              </div>
            ) : (
              tables.map((t) => (
                <div
                  key={t.id}
                  className={`p-3 rounded-xl border bg-cafe-surface flex items-center justify-between gap-3 transition-all ${
                    editingId === t.id ? 'border-cafe-black ring-1 ring-cafe-black' : 'border-cafe-border/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-cafe-bg border border-cafe-border flex items-center justify-center text-cafe-mocha font-bold text-xs shrink-0">
                      {t.name}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs text-cafe-black truncate">{t.label || t.name}</h4>
                      <div className="flex items-center gap-1 text-[10px] text-cafe-grey tabular-nums">
                        <Armchair size={11} />
                        <span>{t.capacity}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditClick(t)}
                      className="w-7 h-7 rounded-lg hover:bg-cafe-bg text-cafe-grey hover:text-cafe-black flex items-center justify-center cursor-pointer transition-colors"
                      title="Edit"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id, t.label || t.name)}
                      className="w-7 h-7 rounded-lg hover:bg-red-50 text-cafe-grey hover:text-red-600 flex items-center justify-center cursor-pointer transition-colors"
                      title="Delete"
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
        <div className="px-5 py-3 border-t border-cafe-border/80 bg-cafe-bg/40 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

