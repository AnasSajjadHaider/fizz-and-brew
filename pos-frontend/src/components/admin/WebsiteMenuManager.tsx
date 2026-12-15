import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Eye, EyeOff, Plus, Search, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { adminApi } from '../../services/adminApi';
import { AddProductModal } from './AddProductModal';

interface WebsiteProductRow {
  id: string;
  categoryId: string;
  name: string;
  imageUrl?: string | null;
  websiteImageUrl?: string | null;
  showOnWebsite?: boolean;
  variants: Array<{ id: string; name: string; price: number }>;
}

interface WebsiteCategoryGroup {
  id: string;
  name: string;
  bannerImageUrl?: string | null;
  products: WebsiteProductRow[];
}

export const WebsiteMenuManager: React.FC = () => {
  const [categories, setCategories] = useState<WebsiteCategoryGroup[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);

  const loadMenu = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getMenu();
      setCategories(res.categories || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMenu();
  }, []);

  const handleUploadWebsiteImage = async (productId: string, file: File) => {
    setBusyId(productId);
    setError('');
    try {
      const res = await adminApi.uploadWebsiteProductImage(productId, file);
      setCategories((prev) =>
        prev.map((cat) => ({
          ...cat,
          products: cat.products.map((p) =>
            p.id === productId ? { ...p, websiteImageUrl: res.product.websiteImageUrl } : p
          ),
        }))
      );
    } catch (err: any) {
      setError(err.message || 'Failed to upload website image');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveWebsiteImage = async (productId: string) => {
    setBusyId(productId);
    setError('');
    try {
      await adminApi.removeWebsiteProductImage(productId);
      setCategories((prev) =>
        prev.map((cat) => ({
          ...cat,
          products: cat.products.map((p) =>
            p.id === productId ? { ...p, websiteImageUrl: null } : p
          ),
        }))
      );
    } catch (err: any) {
      setError(err.message || 'Failed to remove website image');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleVisibility = async (prod: WebsiteProductRow) => {
    const nextVal = prod.showOnWebsite === false;
    setBusyId(prod.id);
    setError('');
    try {
      await adminApi.updateProduct(prod.id, { showOnWebsite: nextVal });
      setCategories((prev) =>
        prev.map((cat) => ({
          ...cat,
          products: cat.products.map((p) =>
            p.id === prod.id ? { ...p, showOnWebsite: nextVal } : p
          ),
        }))
      );
    } catch (err: any) {
      setError(err.message || 'Failed to update visibility');
    } finally {
      setBusyId(null);
    }
  };

  const visibleCategories = categories
    .filter((cat) => activeCategoryId === 'ALL' || cat.id === activeCategoryId)
    .map((cat) => ({
      ...cat,
      products: cat.products.filter(
        (p) =>
          !search.trim() ||
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          cat.name.toLowerCase().includes(search.toLowerCase())
      ),
    }))
    .filter((cat) => cat.products.length > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search website items..."
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMenu()}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddProductOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={13} />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveCategoryId('ALL')}
          className={`h-7 px-3 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
            activeCategoryId === 'ALL'
              ? 'bg-cafe-black text-cafe-bg'
              : 'border border-cafe-border bg-cafe-surface text-cafe-grey hover:bg-cafe-hover'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategoryId(cat.id)}
            className={`h-7 px-3 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
              activeCategoryId === cat.id
                ? 'bg-cafe-black text-cafe-bg'
                : 'border border-cafe-border bg-cafe-surface text-cafe-grey hover:bg-cafe-hover'
            }`}
          >
            {cat.name} ({cat.products.length})
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-900 text-xs font-semibold">
          {error}
        </div>
      )}

      {visibleCategories.length === 0 ? (
        <div className="rounded-2xl border border-cafe-border bg-cafe-surface p-8 text-center text-xs text-cafe-grey font-medium">
          {loading ? 'Loading menu...' : 'No menu items match your filter.'}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleCategories.map((cat) => (
            <div key={cat.id} className="rounded-2xl border border-cafe-border bg-cafe-surface overflow-hidden">
              <div className="px-4 py-2.5 border-b border-cafe-border/70 bg-cafe-bg/50 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-cafe-black">
                  {cat.name}
                </h3>
                <span className="text-[11px] font-bold text-cafe-grey">
                  {cat.products.length} items
                </span>
              </div>
              <div className="divide-y divide-cafe-border/60">
                {cat.products.map((prod) => {
                  const isBusy = busyId === prod.id;
                  const isVisible = prod.showOnWebsite !== false;
                  return (
                    <div
                      key={prod.id}
                      className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-cafe-bg/30"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-12 h-12 rounded-xl border border-cafe-border bg-cafe-bg overflow-hidden shrink-0 flex items-center justify-center">
                          {prod.websiteImageUrl ? (
                            <img
                              src={prod.websiteImageUrl}
                              alt={prod.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon size={16} className="text-cafe-grey" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-cafe-black truncate">
                            {prod.name}
                          </div>
                          <div className="text-[11px] text-cafe-grey truncate">
                            {prod.variants.map((v) => `${v.name}: Rs. ${v.price}`).join(' · ')}
                          </div>
                          <div className="text-[10px] font-semibold text-cafe-grey mt-0.5">
                            {prod.websiteImageUrl
                              ? 'Custom Website Image'
                              : prod.imageUrl
                                ? 'Using POS Image fallback'
                                : 'No Website Image'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label
                          className={`h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-[11px] font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer ${
                            isBusy ? 'opacity-50 pointer-events-none' : ''
                          }`}
                        >
                          <Upload size={12} />
                          <span>{prod.websiteImageUrl ? 'Replace' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadWebsiteImage(prod.id, file);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        {prod.websiteImageUrl && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRemoveWebsiteImage(prod.id)}
                            title="Remove Website Image"
                            className="h-8 w-8 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-cafe-grey flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleVisibility(prod)}
                          className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                            isVisible
                              ? 'border-cafe-black bg-cafe-black text-cafe-bg'
                              : 'border-cafe-border bg-cafe-bg text-cafe-grey'
                          }`}
                        >
                          {isVisible ? <Eye size={12} /> : <EyeOff size={12} />}
                          <span>{isVisible ? 'Visible' : 'Hidden'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <AddProductModal
        isOpen={isAddProductOpen}
        onClose={() => setIsAddProductOpen(false)}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        defaultCategoryId={activeCategoryId !== 'ALL' ? activeCategoryId : undefined}
        onSuccess={() => void loadMenu()}
      />
    </div>
  );
};

