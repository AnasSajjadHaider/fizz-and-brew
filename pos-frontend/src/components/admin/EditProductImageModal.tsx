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
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-cafe-surface border border-cafe-border rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-4 border-b border-cafe-border flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-base text-cafe-black">Update Product Picture</h3>
            <p className="text-xs text-cafe-grey">{product.name} {product.categoryName ? `• ${product.categoryName}` : ''}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-cafe-grey hover:text-cafe-black hover:bg-cafe-hover cursor-pointer transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg border border-red-300 bg-red-50 text-red-800 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Preview Box */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-48 h-48 rounded-2xl border-2 border-dashed border-cafe-border bg-cafe-bg flex items-center justify-center overflow-hidden relative group">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-cafe-grey p-4 text-center">
                  <ImageIcon size={40} className="stroke-1 mb-2 opacity-50" />
                  <span className="text-xs font-medium">No picture uploaded yet</span>
                  <span className="text-[10px] text-zinc-400 mt-1">Default placeholder will be displayed</span>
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
              className="h-9 px-4 rounded-full border border-cafe-border bg-white text-cafe-black hover:bg-cafe-hover font-semibold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
            >
              <Upload size={14} />
              <span>{selectedFile ? 'Choose Different Image' : 'Select Image from Computer'}</span>
            </button>
          </div>

          {selectedFile && (
            <p className="text-center text-xs text-zinc-600 truncate">
              Selected: <span className="font-semibold text-cafe-black">{selectedFile.name}</span> ({(selectedFile.size / 1024).toFixed(0)} KB)
            </p>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-cafe-border bg-cafe-bg flex items-center justify-between gap-2">
          {product.imageUrl ? (
            <button
              type="button"
              disabled={isUploading}
              onClick={handleRemove}
              className="h-9 px-3 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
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
              className="h-9 px-4 rounded-lg border border-cafe-border text-cafe-grey hover:text-cafe-black hover:bg-cafe-hover text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedFile || isUploading}
              onClick={handleUpload}
              className="h-9 px-5 rounded-lg bg-cafe-black text-white hover:bg-black text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors"
            >
              {isUploading ? (
                <span>Saving...</span>
              ) : (
                <>
                  <Check size={14} />
                  <span>Save Picture</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

