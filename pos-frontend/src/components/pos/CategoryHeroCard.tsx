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
      className={`min-w-[155px] md:min-w-[175px] h-26 rounded-2xl border p-3.5 flex flex-col justify-between relative overflow-hidden cursor-pointer select-none transition-all duration-150 ${
        isSelected
          ? 'bg-cafe-black text-cafe-bg border-cafe-black shadow-md'
          : 'bg-cafe-surface text-cafe-black border-cafe-border hover:border-cafe-black/40 shadow-2xs'
      }`}
    >
      {/* Background Watermark Illustration */}
      <div
        className={`absolute -bottom-3 -right-3 pointer-events-none transition-opacity ${
          isSelected ? 'opacity-20 text-white' : 'opacity-10 text-cafe-black'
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
            <span>Low</span>
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-tight ${
              isSelected
                ? 'bg-white/15 text-white/90 border border-white/20'
                : 'bg-cafe-bg/70 text-cafe-grey border border-cafe-border/80'
            }`}
          >
            <Check size={10} className="shrink-0" />
            <span>Ready</span>
          </span>
        )}
      </div>

      {/* Bottom Category Info */}
      <div className="z-10 mt-auto">
        <h3 className="font-black text-sm tracking-tight leading-tight truncate">
          {name}
        </h3>
        <p
          className={`text-[11px] font-medium tabular-nums mt-0.5 ${
            isSelected ? 'text-cafe-latte' : 'text-cafe-grey'
          }`}
        >
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </p>
      </div>
    </div>
  );
};

