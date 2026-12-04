import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Trash2, Edit3, Plus, AlertTriangle, Coffee, Camera, Upload, Globe } from 'lucide-react';
import { adminApi } from '../../services/adminApi';

interface EditProductModalProps {
  product: any;
  categories: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSuccess: () => void;
}

export const EditProductModal: React.FC<EditProductModalProps> = ({
  product,
  categories,
  onClose,
  onSuccess,
}) => {
  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isKitchenItem, setIsKitchenItem] = useState(true);
  const [showOnWebsite, setShowOnWebsite] = useState(true);
  const [variants, setVariants] = useState<Array<{ id?: string; name: string; price: number | ''; websitePrice: number | ''; costPrice: number | ''; isDefault: boolean }>>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (product) {
      setCategoryId(product.categoryId || '');
      setName(product.name || '');
      setDescription(product.description || '');
      setIsKitchenItem(product.isKitchenItem ?? true);
      setShowOnWebsite(product.showOnWebsite ?? true);
      setVariants(
        product.variants?.map((v: any) => ({
          id: v.id,
          name: v.name,
          price: Number(v.price),
          websitePrice: v.websitePrice !== undefined && v.websitePrice !== null ? Number(v.websitePrice) : '',
          costPrice: v.costPrice !== undefined && v.costPrice !== null ? Number(v.costPrice) : '',
          isDefault: v.isDefault ?? false,
        })) || [{ name: 'Regular', price: '', websitePrice: '', costPrice: '', isDefault: true }]
      );
      setSelectedFile(null);
      setPreviewUrl(product.imageUrl || null);
      setRemoveExistingImage(false);
      setError('');
      setShowConfirmDelete(false);
    }
  }, [product]);

  if (!product) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select a valid image file (JPG, PNG, WebP)');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file must be under 5 MB');
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setRemoveExistingImage(false);
    }
  };

  const handleRemovePhoto = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setRemoveExistingImage(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      { name: '', price: '', websitePrice: '', costPrice: '', isDefault: false },
    ]);
  };

  const handleVariantChange = (index: number, field: string, value: any) => {
    setVariants((prev) =>
      prev.map((v, idx) => (idx === index ? { ...v, [field]: value } : v))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product name cannot be empty');
      return;
    }

    for (const v of variants) {
      if (!v.name.trim()) {
        setError('All variants must have a name');
        return;
      }
      if (typeof v.price !== 'number' || !Number.isFinite(v.price) || v.price <= 0) {
        setError(`Please enter a valid price for "${v.name}"`);
        return;
      }
      if (v.websitePrice !== '' && (typeof v.websitePrice !== 'number' || !Number.isFinite(v.websitePrice) || v.websitePrice <= 0)) {
        setError(`Website price must be greater than zero for "${v.name}"`);
        return;
      }
    }

    setLoading(true);
    setError('');

    try {
      await adminApi.updateProduct(product.id, {
        categoryId,
        name: name.trim(),
        description: description.trim() || null,
        isKitchenItem,
        showOnWebsite,
        variants: variants.map((v) => ({
          id: v.id,
          name: v.name.trim(),
          price: Number(v.price),
          websitePrice: typeof v.websitePrice === 'number' && Number.isFinite(v.websitePrice) ? v.websitePrice : null,
          costPrice: typeof v.costPrice === 'number' && Number.isFinite(v.costPrice) ? v.costPrice : 0,
        })),
      });

      // Handle image updates
      if (selectedFile) {
        await adminApi.uploadProductImage(product.id, selectedFile);
      } else if (removeExistingImage && product.imageUrl) {
        await adminApi.removeProductImage(product.id);
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update product');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await adminApi.deleteProduct(product.id);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-cafe-border bg-cafe-surface shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-cafe-border/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Edit3 size={15} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">Edit Product</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-cafe-grey hover:text-cafe-black flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-3.5 flex-1">
          {error && (
            <div className="p-2.5 rounded-xl border border-red-200 bg-red-50 text-red-800 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Delete confirmation banner if active */}
          {showConfirmDelete && (
            <div className="p-3.5 rounded-xl border border-red-300 bg-red-50 space-y-2">
              <div className="flex items-center gap-2 text-red-900 font-bold text-xs">
                <AlertTriangle size={15} />
                <span>Delete product?</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="h-8 px-3 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition-all cursor-pointer"
                >
                  {deleting ? '...' : 'Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfirmDelete(false)}
                  className="h-8 px-3 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Product Image Section */}
          <div className="flex items-center gap-3 p-3 rounded-xl border border-cafe-border/80 bg-cafe-bg/40">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-14 h-14 rounded-xl border-2 border-dashed border-cafe-border hover:border-cafe-black bg-cafe-surface overflow-hidden flex flex-col items-center justify-center cursor-pointer transition-colors shrink-0 group relative"
            >
              {previewUrl ? (
                <>
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                    <Camera size={15} />
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center text-cafe-grey group-hover:text-cafe-black">
                  <Camera size={16} />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cafe-black block">Photo</span>
                {previewUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-cafe-grey mt-0.5 leading-tight truncate">
                {selectedFile ? selectedFile.name : previewUrl ? 'Current' : 'None'}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 text-xs font-bold text-cafe-mocha hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                <Upload size={12} />
                <span>{previewUrl ? 'Change' : 'Upload'}</span>
              </button>
            </div>
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              required
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Product Name */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-semibold text-cafe-black focus:outline-hidden focus:border-cafe-black"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block mb-1">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full p-2.5 rounded-xl border border-cafe-border bg-cafe-bg/60 text-xs font-medium text-cafe-black focus:outline-hidden focus:border-cafe-black"
            />
          </div>

          {/* Kitchen / Barista Token Route Toggle */}
          <div className="px-3 py-2.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Coffee size={15} className="text-cafe-mocha" />
              <span className="text-xs font-bold text-cafe-black">Kitchen Token (KOT)</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isKitchenItem}
                onChange={(e) => setIsKitchenItem(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cafe-black"></div>
            </label>
          </div>

          {/* Show on Website Toggle */}
          <div className="px-3 py-2.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe size={15} className="text-cafe-mocha" />
              <span className="text-xs font-bold text-cafe-black">Show on Website</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={showOnWebsite}
                onChange={(e) => setShowOnWebsite(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cafe-black"></div>
            </label>
          </div>

          {/* Sizes / Variants & Prices */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">
                Variants
              </label>
              <button
                type="button"
                onClick={handleAddVariant}
                className="h-7 px-2.5 rounded-lg border border-cafe-border bg-cafe-bg/70 hover:bg-cafe-hover text-[11px] font-bold text-cafe-black flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus size={12} />
                <span>Add Size</span>
              </button>
            </div>

            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl border border-cafe-border/80 bg-cafe-bg/40 flex flex-wrap items-center gap-2"
                >
                  <div className="flex-1 min-w-[100px]">
                    <input
                      type="text"
                      value={v.name}
                      onChange={(e) => handleVariantChange(idx, 'name', e.target.value)}
                      placeholder="Size"
                      className="w-full h-8 px-2.5 rounded-lg border border-cafe-border bg-cafe-surface text-xs font-semibold focus:border-cafe-black focus:outline-hidden"
                      required
                    />
                  </div>
                  <div className="w-24 flex items-center">
                    <span className="text-[11px] font-bold text-cafe-grey mr-1">Rs.</span>
                    <input
                      type="number"
                      value={v.price}
                      onChange={(e) =>
                        handleVariantChange(idx, 'price', e.target.value === '' ? '' : Number(e.target.value))
                      }
                      placeholder="Price"
                      className="w-full h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface text-xs font-bold font-mono tabular-nums focus:border-cafe-black focus:outline-hidden"
                      required
                      min={1}
                    />
                  </div>
                  <div className="w-24 flex items-center" title="Optional Website Price Override">
                    <span className="text-[10px] font-bold text-cafe-grey mr-1">Web</span>
                    <input
                      type="number"
                      value={v.websitePrice}
                      onChange={(e) =>
                        handleVariantChange(idx, 'websitePrice', e.target.value === '' ? '' : Number(e.target.value))
                      }
                      placeholder="Same"
                      className="w-full h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface text-xs font-semibold font-mono tabular-nums focus:border-cafe-black focus:outline-hidden"
                      min={1}
                    />
                  </div>
                  <div className="w-22 flex items-center">
                    <span className="text-[10px] font-bold text-cafe-grey mr-1">Cost</span>
                    <input
                      type="number"
                      value={v.costPrice}
                      onChange={(e) =>
                        handleVariantChange(idx, 'costPrice', e.target.value === '' ? '' : Number(e.target.value))
                      }
                      placeholder="0"
                      className="w-full h-8 px-2 rounded-lg border border-cafe-border bg-cafe-surface text-xs font-semibold font-mono tabular-nums focus:border-cafe-black focus:outline-hidden"
                      min={0}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Modal Actions Footer */}
        <div className="px-5 py-3.5 border-t border-cafe-border/80 bg-cafe-bg/40 flex items-center justify-between shrink-0">
          {!showConfirmDelete && (
            <button
              type="button"
              onClick={() => setShowConfirmDelete(true)}
              className="h-9 px-3 rounded-xl hover:bg-red-50 text-red-600 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Delete</span>
            </button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
              className="h-9 px-5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
            >
              {loading ? (
                <span>...</span>
              ) : (
                <>
                  <Save size={14} />
                  <span>Save</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
