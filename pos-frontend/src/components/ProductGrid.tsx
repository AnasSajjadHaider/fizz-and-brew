import React from 'react';

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface Product {
  id: string;
  name: string;
  isKitchenItem: boolean;
  isAvailable: boolean;
  variants: ProductVariant[];
}

export interface Category {
  id: string;
  name: string;
  products: Product[];
}

interface ProductGridProps {
  categories: Category[];
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  selectedIndex: number;
  onSelectVariant: (product: Product, variant: ProductVariant) => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  selectedIndex,
  onSelectVariant,
}) => {
  const currentCategory = categories.find((c) => c.id === selectedCategoryId) || categories[0];
  const products = currentCategory?.products || [];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-cafe-bg">
      {/* Category Pills Bar */}
      <div className="h-12 border-b border-cafe-border px-4 flex items-center gap-2 overflow-x-auto shrink-0">
        {categories.map((cat) => {
          const isSelected = cat.id === selectedCategoryId;
          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`h-9 px-4 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
                isSelected
                  ? 'bg-cafe-black text-cafe-bg'
                  : 'bg-cafe-surface border border-cafe-border hover:bg-cafe-hover text-cafe-black'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Product & Variant Tiles Grid */}
      <div className="flex-1 p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {products.map((prod, pIdx) => {
          const isProdAvailable = prod.isAvailable;

          return (
            <div
              key={prod.id}
              className={`p-3 rounded border bg-cafe-surface flex flex-col justify-between transition-all ${
                !isProdAvailable ? 'opacity-50 cursor-not-allowed border-cafe-border' : 'border-cafe-border'
              }`}
            >
              <div>
                <div className="flex justify-between items-start">
                  <h3 className="font-bold text-sm tracking-tight">{prod.name}</h3>
                  {!isProdAvailable && (
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-cafe-black text-cafe-bg">
                      Sold Out
                    </span>
                  )}
                </div>
              </div>

              {/* Variant Buttons */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {prod.variants.map((variant, vIdx) => {
                  const globalIdx = pIdx * 10 + vIdx;
                  const isHighlighted = globalIdx === selectedIndex;
                  const isVariantAvailable = isProdAvailable && variant.isAvailable;

                  return (
                    <button
                      key={variant.id}
                      disabled={!isVariantAvailable}
                      onClick={() => onSelectVariant(prod, variant)}
                      className={`flex-1 min-w-[70px] h-10 px-2 rounded border flex flex-col items-center justify-center text-xs transition-all ${
                        isHighlighted
                          ? 'ring-2 ring-cafe-black bg-cafe-hover font-bold'
                          : 'border-cafe-border hover:bg-cafe-hover'
                      } ${!isVariantAvailable ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                      <span className="font-medium text-[11px] leading-tight">{variant.name}</span>
                      <span className="font-bold text-[11px] text-cafe-black">Rs. {Number(variant.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

