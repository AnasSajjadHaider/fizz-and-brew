import React from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { getCategoryWatermarkKey, WATERMARK_SVGS } from '../../services/beveragePlaceholders';

interface CategoryHeroCardProps {
  id: string;
  name: string;
  itemCount: number;
  isSelected: boolean;
  isLowStock?: boolean;
  onSelect: () => void;
}

export const CategoryHeroCard: React.FC<CategoryHeroCardProps> = ({
  name,
  itemCount,
  isSelected,
  isLowStock = false,
  onSelect,
}) => {
  const watermarkKey = getCategoryWatermarkKey(name);
  const watermarkSvg = WATERMARK_SVGS[watermarkKey] || WATERMARK_SVGS.generic;

  return (
    <div
      onClick={onSelect}
      className={`min-w-[160px] md:min-w-[180px] h-28 rounded-2xl border p-3.5 flex flex-col justify-between relative overflow-hidden cursor-pointer select-none transition-all shadow-2xs ${
        isSelected
          ? 'bg-cafe-black text-white border-cafe-black shadow-md scale-[1.02]'
          : 'bg-white text-cafe-black border-cafe-border hover:border-zinc-400 hover:shadow-xs'
      }`}
    >
      {/* Background Watermark Illustration */}
      <div
        className={`absolute -bottom-3 -right-3 pointer-events-none transition-opacity ${
          isSelected ? 'opacity-20 text-white' : 'opacity-10 text-zinc-900'
        }`}
        dangerouslySetInnerHTML={{ __html: watermarkSvg }}
      />

      {/* Top Status Pill */}
      <div className="flex items-center justify-between z-10">
        {isLowStock ? (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-tight ${
              isSelected
                ? 'bg-red-500/30 text-red-200 border border-red-400/50'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            <AlertCircle size={10} className="shrink-0" />
            <span>Need to re-stock</span>
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-tight ${
              isSelected
                ? 'bg-white/15 text-white/90 border border-white/20'
                : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
            }`}
          >
            <Check size={10} className="shrink-0" />
            <span>Available</span>
          </span>
        )}
      </div>

      {/* Bottom Category Info */}
      <div className="z-10 mt-auto">
        <h3 className="font-extrabold text-sm md:text-base tracking-tight leading-tight truncate">
          {name}
        </h3>
        <p
          className={`text-[11px] font-medium mt-0.5 ${
            isSelected ? 'text-zinc-300' : 'text-zinc-500'
          }`}
        >
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </p>
      </div>
    </div>
  );
};

