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
  
  // Default to first variant
  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    return variants[0]?.id || '';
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
      onClick={handleAdd}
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
      <div className="w-full h-24 sm:h-28 flex items-center justify-center p-1.5 overflow-hidden">
        <img
          src={imageSrc}
          alt={product.name}
          className="max-h-full max-w-full object-contain transition-transform group-hover:scale-105"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).src = getProductImage(product.name, categoryName, null);
          }}
        />
      </div>

      {/* Title & Price Header */}
      <div className="mt-2 pt-2 border-t border-zinc-100">
        <div className="flex items-start justify-between gap-1.5">
          <h4 className="font-extrabold text-xs sm:text-sm text-cafe-black leading-tight truncate flex-1">
            {product.name}
          </h4>
          <span className="font-black text-xs sm:text-sm text-cafe-black shrink-0">
            Rs. {activePrice}
          </span>
        </div>

        {/* Direct Size Pill Buttons (Small / Regular / Large as shown in reference) */}
        {variants.length > 1 && (
          <div className="flex items-center gap-1.5 mt-2.5">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              Size
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              {variants.map((v) => {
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
                    className={`px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cafe-black text-white shadow-2xs'
                        : 'bg-white border border-zinc-200 text-zinc-600 hover:border-black'
                    } ${!v.isAvailable ? 'opacity-35 cursor-not-allowed line-through' : ''}`}
                  >
                    {v.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Section: + Button */}
      <div className="mt-3 pt-1 flex items-center justify-between">
        <span className="text-[10px] font-bold text-zinc-400">
          {variants.length > 1 ? activeVariant?.name : 'Standard'}
        </span>

        <button
          type="button"
          disabled={!isAvailable || (activeVariant && !activeVariant.isAvailable)}
          onClick={handleAdd}
          title={`Add ${activeVariant?.name || ''} to receipt`}
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-zinc-200 bg-white text-cafe-black flex items-center justify-center shrink-0 hover:bg-cafe-black hover:text-white hover:border-cafe-black transition-all cursor-pointer shadow-2xs group-hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus size={14} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
};
