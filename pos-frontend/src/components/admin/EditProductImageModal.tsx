import React, { useState, useRef } from 'react';
import { X, Upload, Trash2, Image as ImageIcon, Check } from 'lucide-react';
import { adminApi } from '../../services/adminApi';

interface EditProductImageModalProps {
  product: {
    id: string;
    name: string;
    categoryName?: string;
    imageUrl?: string | null;
  };
  onClose: () => void;
  onSuccess: (updatedProduct: any) => void;
}

export const EditProductImageModal: React.FC<EditProductImageModalProps> = ({
  product,
  onClose,
  onSuccess,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(product.imageUrl || null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select a valid image file (JPG, PNG, WebP).');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError('File size must be under 5 MB.');
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setError(null);
    try {
      const res = await adminApi.uploadProductImage(product.id, selectedFile);
      onSuccess(res.product);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to upload image');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!window.confirm(`Remove custom picture for "${product.name}"?`)) return;
    setIsUploading(true);
    setError(null);
    try {
      const res = await adminApi.removeProductImage(product.id);
      onSuccess(res.product);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to remove image');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-cafe-surface border border-cafe-border rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-cafe-border/80 flex items-center justify-between">
          <div>
            <h3 className="font-black text-sm tracking-tight text-cafe-black">Product Photo</h3>
            <p className="text-[11px] text-cafe-grey">{product.name}{product.categoryName ? ` · ${product.categoryName}` : ''}</p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg border border-cafe-border bg-cafe-bg/70 text-cafe-grey hover:text-cafe-black hover:bg-cafe-hover flex items-center justify-center cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Preview Box */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-44 h-44 rounded-2xl border-2 border-dashed border-cafe-border bg-cafe-bg/50 flex items-center justify-center overflow-hidden relative group">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-cafe-grey p-4 text-center">
                  <ImageIcon size={34} className="stroke-1 mb-1.5 opacity-50" />
                  <span className="text-xs font-medium">No photo</span>
                </div>
              )}
            </div>
          </div>

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* File Select Action */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-bg/70 text-cafe-black hover:bg-cafe-hover font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Upload size={14} />
              <span>{selectedFile ? 'Change' : 'Choose Photo'}</span>
            </button>
          </div>

          {selectedFile && (
            <p className="text-center text-[11px] text-cafe-grey truncate tabular-nums">
              <span className="font-semibold text-cafe-black">{selectedFile.name}</span> ({(selectedFile.size / 1024).toFixed(0)} KB)
            </p>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-cafe-border/80 bg-cafe-bg/40 flex items-center justify-between gap-2">
          {product.imageUrl ? (
            <button
              type="button"
              disabled={isUploading}
              onClick={handleRemove}
              className="h-9 px-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Trash2 size={14} />
              <span>Remove</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isUploading}
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-cafe-border bg-cafe-surface text-cafe-grey hover:text-cafe-black hover:bg-cafe-hover text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedFile || isUploading}
              onClick={handleUpload}
              className="h-9 px-5 rounded-xl bg-cafe-black text-cafe-bg hover:bg-cafe-mocha text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {isUploading ? (
                <span>...</span>
              ) : (
                <>
                  <Check size={14} />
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

