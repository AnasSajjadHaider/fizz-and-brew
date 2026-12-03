import React, { useState } from 'react';
import { Plus } from 'lucide-react';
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
  const isAvailable = product.isAvailable;
  const variants = product.variants || [];

  // Sort variants so Regular always appears first, then Large
  const sortedVariants = [...variants].sort((a, b) => {
    if (a.name.toLowerCase().includes('reg')) return -1;
    if (b.name.toLowerCase().includes('reg')) return 1;
    return 0;
  });
  
  // Default to Regular variant
  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    const regular = variants.find((v) => v.name.toLowerCase().includes('reg'));
    return regular ? regular.id : variants[0]?.id || '';
  });

  const activeVariant = variants.find((v) => v.id === selectedVariantId) || variants[0];
  const activePrice = activeVariant ? Number(activeVariant.price) : 0;
  const imageSrc = getProductImage(product.name, categoryName, product.imageUrl);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAvailable || !activeVariant || !activeVariant.isAvailable) return;
    onSelectVariant(product, activeVariant);
  };

  return (
    <div
      className={`rounded-2xl bg-cafe-surface border border-cafe-border p-3.5 flex flex-col justify-between transition-all select-none relative group ${
        !isAvailable
          ? 'opacity-55 bg-cafe-bg/40'
          : 'hover:shadow-md hover:border-cafe-black/45'
      }`}
    >
      {/* Out of Stock Overlay Badge */}
      {!isAvailable && (
        <span className="absolute top-3 left-3 z-10 text-[9px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-cafe-black text-cafe-bg tracking-wider">
          Sold Out
        </span>
      )}

      {/* Product Image Stage */}
      <div className="w-full h-24 sm:h-28 flex items-center justify-center p-1.5 overflow-hidden">
        <img
          src={imageSrc}
          alt={product.name}
          className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-105"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).src = getProductImage(product.name, categoryName, null);
          }}
        />
      </div>

      {/* Title & Price Header */}
      <div className="mt-2 pt-2.5 border-t border-cafe-border/60">
        <div className="flex items-start justify-between gap-1.5">
          <h4 className="font-extrabold text-xs sm:text-sm tracking-tight text-cafe-black leading-tight line-clamp-2 flex-1">
            {product.name}
          </h4>
          <span className="font-mono tabular-nums font-black text-xs sm:text-sm text-cafe-black shrink-0">
            Rs. {activePrice}
          </span>
        </div>

        {/* Centered Large Size Pill Buttons (Regular & Large) */}
        {sortedVariants.length > 1 && (
          <div className="flex items-center justify-center gap-1.5 mt-2.5 w-full">
            {sortedVariants.map((v) => {
              const isSelected = v.id === selectedVariantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={!v.isAvailable}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedVariantId(v.id);
                  }}
                  className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black transition-all cursor-pointer text-center ${
                    isSelected
                      ? 'bg-cafe-black text-cafe-bg shadow-2xs'
                      : 'bg-cafe-bg/60 border border-cafe-border text-cafe-grey hover:text-cafe-black hover:border-cafe-black/50'
                  } ${!v.isAvailable ? 'opacity-35 cursor-not-allowed line-through' : ''}`}
                >
                  {v.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Action Section: Full-Width Add to Cart Button */}
      <div className="mt-3 pt-1">
        <button
          type="button"
          disabled={!isAvailable || (activeVariant && !activeVariant.isAvailable)}
          onClick={handleAdd}
          className="w-full h-9 rounded-xl bg-cafe-black text-cafe-bg font-extrabold text-xs flex items-center justify-center gap-1.5 hover:bg-cafe-mocha transition-all cursor-pointer active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus size={14} strokeWidth={2.5} />
          <span>Add</span>
        </button>
      </div>
    </div>
  );
};
