import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Trash2, ShoppingBag, Coffee, Camera, Upload, Globe } from 'lucide-react';
import { adminApi } from '../../services/adminApi';

interface AddProductModalProps {
  isOpen: boolean;
  categories: Array<{ id: string; name: string }>;
  defaultCategoryId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface VariantRow {
  name: string;
  price: number | '';
  websitePrice: number | '';
  costPrice: number | '';
  isDefault: boolean;
}

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  categories,
  defaultCategoryId,
  onClose,
  onSuccess,
}) => {
  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isKitchenItem, setIsKitchenItem] = useState(true);
  const [showOnWebsite, setShowOnWebsite] = useState(true);
  const [variants, setVariants] = useState<VariantRow[]>([
    { name: 'Regular', price: '', websitePrice: '', costPrice: '', isDefault: true },
  ]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCategoryId(defaultCategoryId && defaultCategoryId !== 'ALL' ? defaultCategoryId : (categories[0]?.id || ''));
      setName('');
      setDescription('');
      setIsKitchenItem(true);
      setShowOnWebsite(true);
      setVariants([{ name: 'Regular', price: '', websitePrice: '', costPrice: '', isDefault: true }]);
      setSelectedFile(null);
      setPreviewUrl(null);
      setError('');
    }
  }, [isOpen, defaultCategoryId, categories]);

  if (!isOpen) return null;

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
    }
  };

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      { name: '', price: '', websitePrice: '', costPrice: '', isDefault: false },
    ]);
  };

  const handleRemoveVariant = (index: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleVariantChange = (index: number, field: keyof VariantRow, value: any) => {
    setVariants((prev) =>
      prev.map((v, idx) => {
        if (idx === index) {
          return { ...v, [field]: value };
        }
        if (field === 'isDefault' && value === true) {
          return { ...v, isDefault: false };
        }
        return v;
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      setError('Please select a category');
      return;
    }
    if (!name.trim()) {
      setError('Please enter a product name');
      return;
    }

    // Validate variants
    for (const v of variants) {
      if (!v.name.trim()) {
        setError('All size/variant rows must have a name (e.g. Regular, Large)');
        return;
      }
      if (typeof v.price !== 'number' || !Number.isFinite(v.price) || v.price <= 0) {
        setError(`Please enter a valid price greater than zero for "${v.name}"`);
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
      const res = await adminApi.createProduct({
        categoryId,
        name: name.trim(),
        description: description.trim() || undefined,
        isKitchenItem,
        isAvailable: true,
        showOnWebsite,
        variants: variants.map((v, idx) => ({
          name: v.name.trim(),
          price: Number(v.price),
          websitePrice: typeof v.websitePrice === 'number' && Number.isFinite(v.websitePrice) ? v.websitePrice : null,
          costPrice: typeof v.costPrice === 'number' && Number.isFinite(v.costPrice) ? v.costPrice : 0,
          isDefault: v.isDefault ?? idx === 0,
        })),
      });

      // Upload image if selected
      if (selectedFile && res.product?.id) {
        try {
          await adminApi.uploadProductImage(res.product.id, selectedFile);
        } catch (uploadErr) {
          console.warn('Product created, but image upload encountered an error:', uploadErr);
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-cafe-border bg-cafe-surface shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-cafe-border/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingBag size={15} className="text-cafe-black" />
            <h3 className="font-black text-sm tracking-tight text-cafe-black">New Product</h3>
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
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5 flex-1">
          {error && (
            <div className="p-2.5 rounded-xl border border-red-200 bg-red-50 text-red-800 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Product Image Upload Section */}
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
                    onClick={() => {
                      setSelectedFile(null);
                      setPreviewUrl(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-cafe-grey mt-0.5 leading-tight truncate">
                {selectedFile ? selectedFile.name : 'Optional'}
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
              <option value="" disabled>Select</option>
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
              placeholder="Product name..."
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
              placeholder="Optional..."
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

          {/* Sizes / Variants & Prices Builder */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-widest text-cafe-grey block">
                Variants *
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
                  {variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(idx)}
                      className="w-8 h-8 rounded-lg hover:bg-red-50 text-cafe-grey hover:text-red-600 flex items-center justify-center cursor-pointer transition-colors"
                      title="Remove"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Modal Actions Footer */}
        <div className="px-5 py-3.5 border-t border-cafe-border/80 bg-cafe-bg/40 grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="h-9 rounded-xl border border-cafe-border bg-cafe-surface hover:bg-cafe-hover text-xs font-bold text-cafe-black cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="h-9 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
          >
            {loading ? (
              <span>...</span>
            ) : (
              <>
                <Plus size={14} />
                <span>Save</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
