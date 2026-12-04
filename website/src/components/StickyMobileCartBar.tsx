'use client';

import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { formatPrice } from '@/lib/format';

export function StickyMobileCartBar() {
  const { itemCount, subtotal, isHydrated } = useCart();
  const { openCart } = useCartUI();

  if (!isHydrated || itemCount === 0) return null;

  return (
    <div className="tablet:hidden fixed bottom-0 inset-x-0 z-30 border-t border-hairline bg-white/95 backdrop-blur px-4 py-3">
      <button
        type="button"
        onClick={openCart}
        className="flex w-full min-h-[48px] items-center justify-between rounded-pill bg-primary px-5 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors active:bg-textOnDark"
      >
        <span className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5" />
          <span>
            {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
          </span>
        </span>
        <span>View Cart · {formatPrice(subtotal)}</span>
      </button>
    </div>
  );
}
