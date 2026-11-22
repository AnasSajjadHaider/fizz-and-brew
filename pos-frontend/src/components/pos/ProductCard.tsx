import React, { useState, useRef, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { getProductImage } from '../../services/beveragePlaceholders';

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface Product {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  isKitchenItem: boolean;
  isAvailable: boolean;
  variants: ProductVariant[];
}

interface ProductCardProps {
  product: Product;
  categoryName: string;
  onSelectVariant: (product: Product, variant: ProductVariant) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  categoryName,
  onSelectVariant,
}) => {
  const [showVariantPopover, setShowVariantPopover] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isAvailable = product.isAvailable;
  const variants = product.variants || [];
  const minPrice = variants.length > 0 ? Math.min(...variants.map((v) => Number(v.price))) : 0;
  const imageSrc = getProductImage(product.name, categoryName, product.imageUrl);

  // Close popover when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setShowVariantPopover(false);
      }
    }
    if (showVariantPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showVariantPopover]);

  const handleCardClick = () => {
    if (!isAvailable) return;
    if (variants.length === 1) {
      onSelectVariant(product, variants[0]);
    } else if (variants.length > 1) {
      setShowVariantPopover(true);
    }
  };

  const handlePlusClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleCardClick();
  };

  const handleChooseVariant = (variant: ProductVariant, e: React.MouseEvent) => {
    e.stopPropagation();
    setShowVariantPopover(false);
    onSelectVariant(product, variant);
  };

  return (
    <div
      onClick={handleCardClick}
      className={`rounded-3xl bg-white border border-cafe-border p-3.5 flex flex-col justify-between transition-all select-none relative group ${
        !isAvailable
          ? 'opacity-55 cursor-not-allowed bg-zinc-50'
          : 'hover:shadow-md hover:border-zinc-400 cursor-pointer'
      }`}
    >
      {/* Out of Stock Overlay Badge */}
      {!isAvailable && (
        <span className="absolute top-3 left-3 z-10 text-[9px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-cafe-black text-white tracking-wider shadow-xs">
          Sold Out
        </span>
      )}

      {/* Product Image Stage */}
      <div className="w-full h-28 flex items-center justify-center p-1.5 overflow-hidden">
        <img
          src={imageSrc}
          alt={product.name}
          className="max-h-full max-w-full object-contain transition-transform group-hover:scale-105"
          loading="lazy"
          onError={(e) => {
            // Fallback to placeholder if custom image fails to load
            (e.target as HTMLImageElement).src = getProductImage(product.name, categoryName, null);
          }}
        />
      </div>

      {/* Product Info & Action Button */}
      <div className="mt-2 pt-2 border-t border-zinc-100 flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h4 className="font-extrabold text-sm text-cafe-black leading-tight truncate">
            {product.name}
          </h4>
          <p className="text-xs font-semibold text-zinc-600 mt-0.5">
            {variants.length > 1 ? `From Rs. ${minPrice}` : `Rs. ${minPrice}`}
          </p>
        </div>

        {/* Circular + Button */}
        <button
          type="button"
          disabled={!isAvailable}
          onClick={handlePlusClick}
          title={variants.length > 1 ? 'Choose size' : 'Add to receipt'}
          className="w-8 h-8 rounded-full border border-zinc-200 bg-white text-cafe-black flex items-center justify-center shrink-0 hover:bg-cafe-black hover:text-white hover:border-cafe-black transition-all cursor-pointer shadow-2xs group-hover:scale-105"
        >
          <Plus size={15} strokeWidth={2.5} />
        </button>
      </div>

      {/* Instant Variant Popover (Decision Q4) */}
      {showVariantPopover && (
        <div
          ref={popoverRef}
          className="absolute inset-0 z-30 bg-cafe-surface/95 backdrop-blur-xs rounded-3xl p-3 flex flex-col justify-between border border-cafe-black shadow-xl animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="flex items-center justify-between border-b border-cafe-border pb-1.5">
            <span className="text-[11px] font-extrabold text-cafe-black uppercase tracking-wider">
              Select Size
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowVariantPopover(false);
              }}
              className="p-1 text-zinc-400 hover:text-zinc-800 rounded-full"
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex flex-col gap-1.5 my-auto overflow-y-auto max-h-32 py-1">
            {variants.map((v) => (
              <button
                key={v.id}
                disabled={!v.isAvailable}
                onClick={(e) => handleChooseVariant(v, e)}
                className={`w-full py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-between border transition-all ${
                  v.isAvailable
                    ? 'border-cafe-border bg-white text-cafe-black hover:bg-cafe-black hover:text-white hover:border-cafe-black cursor-pointer shadow-2xs'
                    : 'opacity-40 border-dashed border-zinc-300 text-zinc-400 cursor-not-allowed'
                }`}
              >
                <span>{v.name}</span>
                <span>Rs. {v.price}</span>
              </button>
            ))}
          </div>

          <p className="text-[10px] text-center text-zinc-500 font-medium">
            Single-click to add to receipt
          </p>
        </div>
      )}
    </div>
  );
};
