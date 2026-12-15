import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { adminApi } from '../../services/adminApi';
import { Search, RefreshCw, Check, X, Camera, Plus, Layers, Edit3, LayoutGrid, ClipboardList, Trash2, Sparkles } from 'lucide-react';
import { ModifiersManagerModal } from './ModifiersManagerModal';
import { EditProductImageModal } from './EditProductImageModal';
import { AddCategoryModal } from './AddCategoryModal';
import { AddProductModal } from './AddProductModal';
import { EditProductModal } from './EditProductModal';
import { ManageTablesModal } from './ManageTablesModal';
import { RecipeModal, RecipeVariantTarget, CopyableVariantOption } from './RecipeModal';

interface MenuVariant {
  id: string;
  name: string;
  price: number;
  websitePrice?: number | null;
  isAvailable: boolean;
  recipes?: Array<{ id: string; _count?: { items: number } }>;
}

interface MenuProduct {
  id: string;
  name: string;
  description: string | null;
  imageUrl?: string | null;
  isKitchenItem: boolean;
  isAvailable: boolean;
  showOnWebsite?: boolean;
  variants: MenuVariant[];
}

interface MenuCategory {
  id: string;
  name: string;
  sortOrder?: number;
  isTaxable?: boolean;
  products: MenuProduct[];
}

export const MenuTab: React.FC = () => {
  // SWR: Initialize instantly from cache
  const [categories, setCategories] = useState<MenuCategory[]>(() => {
    try {
      const cached = sessionStorage.getItem('fb_cache_menu');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('ALL');
  const [error, setError] = useState('');
  const [editingImageProduct, setEditingImageProduct] = useState<any | null>(null);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isManageTablesOpen, setIsManageTablesOpen] = useState(false);
  const [isModifiersOpen, setIsModifiersOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [recipeVariant, setRecipeVariant] = useState<RecipeVariantTarget | null>(null);
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatSort, setEditCatSort] = useState('0');
  const [editCatTaxable, setEditCatTaxable] = useState(true);
  const [savingCat, setSavingCat] = useState(false);

  const copyOptions: CopyableVariantOption[] = categories.flatMap((cat) =>
    cat.products.flatMap((prod) =>
      (prod.variants || [])
        .filter((v) => (v.recipes?.[0]?._count?.items || 0) > 0)
        .map((v) => ({
          id: v.id,
          label: `${prod.name} (${v.name})`,
        }))
    )
  );

  const fetchMenu = async (isManual = false) => {
    if (isManual) setLoading(true);
    setError('');
    try {
      const data = await api.getMenu();
      setCategories(data.categories);
      sessionStorage.setItem('fb_cache_menu', JSON.stringify(data.categories));
    } catch (err: any) {
      setError(err.message || 'Failed to load menu catalog');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const handleToggleProduct = async (product: MenuProduct) => {
    const nextVal = !product.isAvailable;
    // Optimistic update
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        products: cat.products.map((p) =>
          p.id === product.id ? { ...p, isAvailable: nextVal } : p
        ),
      }))
    );

    try {
      await adminApi.toggleProductAvailability({
        targetType: 'PRODUCT',
        targetId: product.id,
        isAvailable: nextVal,
      });
    } catch (err: any) {
      alert(err.message || 'Failed to update product availability');
      // Rollback
      fetchMenu();
    }
  };

  const handleToggleVariant = async (variant: MenuVariant, productId: string) => {
    const nextVal = !variant.isAvailable;
    // Optimistic update
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        products: cat.products.map((p) => {
          if (p.id !== productId) return p;
          return {
            ...p,
            variants: p.variants.map((v) =>
              v.id === variant.id ? { ...v, isAvailable: nextVal } : v
            ),
          };
        }),
      }))
    );

    try {
      await adminApi.toggleProductAvailability({
        targetType: 'VARIANT',
        targetId: variant.id,
        isAvailable: nextVal,
      });
    } catch (err: any) {
      alert(err.message || 'Failed to update variant availability');
      fetchMenu();
    }
  };

  const allProducts = categories.flatMap((c) =>
    c.products.map((p) => ({ ...p, categoryName: c.name, categoryId: c.id }))
  );

  const filteredProducts = allProducts
    .filter((p) => activeCategoryId === 'ALL' || p.categoryId === activeCategoryId)
    .filter((p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.categoryName.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <div className="space-y-4">
      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative w-full sm:flex-1 sm:max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cafe-grey" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-cafe-border bg-cafe-surface text-xs font-medium focus:border-cafe-black focus:outline-hidden"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <button
            type="button"
            onClick={() => setIsManageTablesOpen(true)}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <LayoutGrid size={14} />
            <span>Tables</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddCategoryOpen(true)}
            className="h-9 px-3 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Layers size={14} />
            <span>+ Category</span>
          </button>

          <button
            type="button"
            onClick={() => setIsModifiersOpen(true)}
            className="h-9 px-3.5 rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Sparkles size={14} />
            <span>Add-ons & Toppings</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddProductOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus size={14} />
            <span>Add Product</span>
          </button>

          <button
            onClick={() => fetchMenu(true)}
            disabled={loading}
            className="h-9 w-9 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-cafe-black flex items-center justify-center cursor-pointer transition-colors"
            title="Refresh"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Category Pills Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setActiveCategoryId('ALL')}
          className={`h-7 px-3 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer ${
            activeCategoryId === 'ALL'
              ? 'bg-cafe-black text-cafe-bg'
              : 'border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-cafe-grey'
          }`}
        >
          All ({allProducts.length})
        </button>
        {categories.map((cat) => (
          <div key={cat.id} className="inline-flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => setActiveCategoryId(cat.id)}
              className={`h-7 px-3 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                activeCategoryId === cat.id
                  ? 'bg-cafe-black text-cafe-bg'
                  : 'border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-cafe-grey'
              }`}
            >
              <span>{cat.name} ({cat.products.length})</span>
              {cat.isTaxable === false && (
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase tracking-wider ${
                  activeCategoryId === cat.id
                    ? 'bg-cafe-bg/20 text-cafe-bg'
                    : 'bg-cafe-bg border border-cafe-border text-cafe-grey'
                }`}>
                  No Tax
                </span>
              )}
            </button>
            {activeCategoryId === cat.id && (
              <>
                <button
                  type="button"
                  title={cat.isTaxable === false ? 'Enable Tax' : 'Disable Tax'}
                  onClick={async () => {
                    try {
                      await adminApi.updateCategory(cat.id, { isTaxable: cat.isTaxable === false });
                      await fetchMenu(true);
                    } catch (err: any) {
                      setError(err.message || 'Failed to update category tax');
                    }
                  }}
                  className={`h-7 px-2.5 rounded-full border text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    cat.isTaxable === false
                      ? 'border-cafe-border bg-cafe-bg text-cafe-grey hover:border-cafe-black hover:text-cafe-black'
                      : 'border-cafe-black bg-cafe-black text-cafe-bg hover:bg-cafe-mocha'
                  }`}
                >
                  {cat.isTaxable === false ? 'Tax OFF' : 'Tax ON'}
                </button>
                <button
                  type="button"
                  title="Edit Category"
                  onClick={() => {
                    setEditingCategory(cat);
                    setEditCatName(cat.name);
                    setEditCatSort(String(cat.sortOrder ?? 0));
                    setEditCatTaxable(cat.isTaxable !== false);
                  }}
                  className="w-7 h-7 rounded-full border border-cafe-border bg-cafe-surface hover:bg-cafe-black hover:text-cafe-bg text-cafe-grey flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Edit3 size={11} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Products & Variants Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredProducts.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs text-cafe-grey font-medium border border-cafe-border rounded-2xl bg-cafe-surface">
            {loading ? 'Loading...' : 'No items.'}
          </div>
        ) : (
          filteredProducts.map((p) => (
            <div
              key={p.id}
              className={`p-4 rounded-2xl border transition-all shadow-xs space-y-3 ${
                p.isAvailable
                  ? 'border-cafe-border bg-cafe-surface'
                  : 'border-red-200 bg-red-50/40 opacity-80'
              }`}
            >
              {/* Product Header & Main Toggle */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-3 min-w-0">
                  {/* Picture Thumbnail / Upload trigger */}
                  <button
                    type="button"
                    onClick={() => setEditingImageProduct(p)}
                    title="Photo"
                    className="w-11 h-11 rounded-xl border border-cafe-border bg-cafe-bg overflow-hidden shrink-0 flex items-center justify-center group relative cursor-pointer hover:border-cafe-black transition-all"
                  >
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="flex flex-col items-center text-cafe-grey group-hover:text-cafe-black">
                        <Camera size={15} />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                      <Camera size={13} />
                    </div>
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block truncate">
                        {p.categoryName}
                      </span>
                      {p.showOnWebsite === false && (
                        <span className="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-700 text-[9px] font-bold uppercase tracking-wider shrink-0">
                          Web Off
                        </span>
                      )}
                    </div>
                    <h4 className="font-extrabold text-sm tracking-tight text-cafe-black leading-tight truncate">{p.name}</h4>
                    {p.description && (
                      <p className="text-[11px] text-cafe-grey line-clamp-1 mt-0.5">{p.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Edit Product Button */}
                  <button
                    type="button"
                    onClick={() => setEditingProduct(p)}
                    title="Edit"
                    className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-black hover:text-cafe-bg hover:border-cafe-black text-cafe-grey flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Edit3 size={13} />
                  </button>

                  {/* 1-Click Product Level Toggle */}
                  <button
                    onClick={() => handleToggleProduct(p)}
                    title={p.isAvailable ? 'Out' : 'In'}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      p.isAvailable
                        ? 'bg-green-100 text-green-900 border border-green-300 hover:bg-green-200'
                        : 'bg-red-600 text-white hover:bg-red-700'
                    }`}
                  >
                    {p.isAvailable ? (
                      <>
                        <Check size={11} />
                        <span>In</span>
                      </>
                    ) : (
                      <>
                        <X size={11} />
                        <span>Out</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Variants Sub-grid */}
              {p.variants && p.variants.length > 0 && (
                <div className="pt-2.5 border-t border-cafe-border/60 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">
                    Variants
                  </span>
                  <div className="space-y-1">
                    {p.variants.map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 sm:py-1.5 rounded-xl bg-cafe-bg/60 border border-cafe-border/50 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-cafe-black truncate">{v.name}</span>
                          <span className="font-mono tabular-nums text-cafe-grey text-[11px]">
                            Rs. {Number(v.price).toLocaleString()}
                          </span>
                          {v.websitePrice !== undefined && v.websitePrice !== null && (
                            <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800">
                              Web Rs. {Number(v.websitePrice).toLocaleString()}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setRecipeVariant({
                                id: v.id,
                                name: v.name,
                                productName: p.name,
                                price: Number(v.price),
                              })
                            }
                            title="Recipe"
                            className={`h-6 px-2 rounded-lg border text-[10px] font-bold tabular-nums inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              (v.recipes?.[0]?._count?.items || 0) > 0
                                ? 'border-cafe-black bg-cafe-surface text-cafe-black hover:bg-cafe-black hover:text-cafe-bg'
                                : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            <ClipboardList size={10} />
                            <span>
                              {(v.recipes?.[0]?._count?.items || 0) > 0
                                ? `${v.recipes![0]._count!.items}`
                                : 'Recipe'}
                            </span>
                          </button>

                          <button
                            onClick={() => handleToggleVariant(v, p.id)}
                            disabled={!p.isAvailable}
                            className={`h-6 px-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                              !p.isAvailable
                                ? 'opacity-40 cursor-not-allowed bg-zinc-200 text-zinc-600'
                                : v.isAvailable
                                ? 'bg-green-700 text-white'
                                : 'bg-red-600 text-white'
                            }`}
                          >
                            {v.isAvailable ? 'In' : 'Out'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Product Image Upload Modal */}
      {editingImageProduct && (
        <EditProductImageModal
          product={editingImageProduct}
          onClose={() => setEditingImageProduct(null)}
          onSuccess={(updated) => {
            setCategories((prev) => {
              const next = prev.map((cat) => ({
                ...cat,
                products: cat.products.map((prod) =>
                  prod.id === updated.id ? { ...prod, imageUrl: updated.imageUrl } : prod
                ),
              }));
              sessionStorage.setItem('fb_cache_menu', JSON.stringify(next));
              return next;
            });
          }}
        />
      )}

      {/* Add-ons & Toppings Manager Modal */}
      {isModifiersOpen && (
        <ModifiersManagerModal
          categories={categories}
          onClose={() => setIsModifiersOpen(false)}
          onUpdated={() => fetchMenu(true)}
        />
      )}

      {/* Add Category Modal */}
      <AddCategoryModal
        isOpen={isAddCategoryOpen}
        onClose={() => setIsAddCategoryOpen(false)}
        onSuccess={() => fetchMenu(true)}
      />

      {/* Add Product Modal */}
      <AddProductModal
        isOpen={isAddProductOpen}
        categories={categories}
        defaultCategoryId={activeCategoryId}
        onClose={() => setIsAddProductOpen(false)}
        onSuccess={() => fetchMenu(true)}
      />

      {/* Edit Product Modal */}
      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          categories={categories}
          onClose={() => setEditingProduct(null)}
          onSuccess={() => fetchMenu(true)}
        />
      )}

      {/* Manage Tables Modal */}
      <ManageTablesModal
        isOpen={isManageTablesOpen}
        onClose={() => setIsManageTablesOpen(false)}
      />

      {/* Recipe & Stock Deduction Modal */}
      <RecipeModal
        isOpen={Boolean(recipeVariant)}
        variant={recipeVariant}
        copyOptions={copyOptions}
        onClose={() => setRecipeVariant(null)}
        onSaved={() => fetchMenu(true)}
      />

      {/* Edit / Delete Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editCatName.trim()) return;
              try {
                setSavingCat(true);
                await adminApi.updateCategory(editingCategory.id, {
                  name: editCatName.trim(),
                  sortOrder: Number(editCatSort) || 0,
                  isTaxable: editCatTaxable,
                });
                setEditingCategory(null);
                await fetchMenu(true);
              } catch (err: any) {
                setError(err.message || 'Failed to update category');
              } finally {
                setSavingCat(false);
              }
            }}
            className="w-full max-w-sm rounded-2xl border border-cafe-border bg-cafe-surface p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-cafe-border/80">
              <h3 className="text-sm font-black tracking-tight text-cafe-black">Edit Category</h3>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover flex items-center justify-center text-cafe-grey hover:text-cafe-black cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-cafe-grey mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-semibold focus:outline-hidden focus:border-cafe-black"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-cafe-grey mb-1">Sort Order</label>
                <input
                  type="number"
                  value={editCatSort}
                  onChange={(e) => setEditCatSort(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 font-mono font-semibold focus:outline-hidden focus:border-cafe-black"
                />
              </div>
              <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-cafe-border bg-cafe-bg/60 cursor-pointer">
                <span className="font-bold text-cafe-black">Taxable</span>
                <input
                  type="checkbox"
                  checked={editCatTaxable}
                  onChange={(e) => setEditCatTaxable(e.target.checked)}
                  className="w-4 h-4 accent-cafe-black cursor-pointer"
                />
              </label>
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={savingCat}
                onClick={async () => {
                  if (!window.confirm(`Delete category "${editingCategory.name}" and hide its products?`)) return;
                  try {
                    setSavingCat(true);
                    await adminApi.deleteCategory(editingCategory.id);
                    setEditingCategory(null);
                    setActiveCategoryId('ALL');
                    await fetchMenu(true);
                  } catch (err: any) {
                    setError(err.message || 'Failed to delete category');
                  } finally {
                    setSavingCat(false);
                  }
                }}
                className="h-9 px-3 rounded-xl hover:bg-red-50 text-red-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="h-9 px-4 rounded-xl bg-cafe-black text-cafe-bg text-xs font-bold hover:bg-cafe-mocha disabled:opacity-50 cursor-pointer"
                >
                  {savingCat ? '...' : 'Save'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

