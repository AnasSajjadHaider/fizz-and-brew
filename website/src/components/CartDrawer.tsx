'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2, X, AlertCircle } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { formatPrice } from '@/lib/format';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

export function CartDrawer() {
  const { items, itemCount, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const { isCartOpen, closeCart } = useCartUI();

  useBodyScrollLock(isCartOpen);

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCart();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, closeCart]);

  if (!isCartOpen) return null;

  const hasUnavailable = items.some((i) => i.unavailable);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end tablet:items-stretch tablet:justify-end bg-deepBrown/60"
      role="dialog"
      aria-modal="true"
      aria-label="Your Order Cart"
    >
      {/* Backdrop click */}
      <button
        type="button"
        aria-label="Close cart"
        onClick={closeCart}
        className="absolute inset-0 cursor-default touch-none"
      />

      {/* Drawer / Bottom Sheet */}
      <div className="relative z-10 flex w-full max-h-[88dvh] tablet:max-h-none tablet:h-full tablet:max-w-md flex-col rounded-t-[20px] tablet:rounded-none bg-white border-t tablet:border-t-0 tablet:border-l border-hairline overflow-hidden">
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-3 pb-1 tablet:hidden">
          <div className="h-1 w-10 rounded-pill bg-hairline" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-hairline">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-darkBrown" />
            <h2 className="font-heading text-lg uppercase text-darkBrown">
              Your Cart ({itemCount})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="min-h-[44px] px-3 font-label text-sm uppercase tracking-wider text-darkBrown/70 hover:text-darkBrown transition-colors"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={closeCart}
              aria-label="Close cart"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-hairline text-darkBrown hover:bg-warmWhite transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-3">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center space-y-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-warmWhite border border-hairline text-darkBrown">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <p className="font-label text-xl uppercase text-darkBrown">
                  Your cart is empty
                </p>
                <p className="font-body text-base text-darkBrown/70 max-w-xs">
                  Add handcrafted espresso, cold brews, or signature craft sodas to get started.
                </p>
              </div>
              <Link
                href="/#menu"
                onClick={closeCart}
                className="inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-6 font-label text-base uppercase tracking-wider text-darkBrown hover:bg-textOnDark transition-colors"
              >
                Browse Menu
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const modExtra = item.modifiers.reduce((s, m) => s + m.extraPrice, 0);
              const lineTotal = (item.unitPrice + modExtra) * item.quantity;

              return (
                <div
                  key={item.cartKey}
                  className={`rounded-card border p-4 transition-colors ${
                    item.unavailable
                      ? 'border-red-300 bg-red-50/70'
                      : 'border-hairline bg-warmWhite'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-label text-lg uppercase text-darkBrown leading-tight">
                          {item.productName}
                        </h3>
                        {item.unavailable && (
                          <span className="inline-flex items-center gap-1 rounded-pill bg-red-100 px-2.5 py-0.5 font-label text-xs uppercase text-red-800">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Sold Out
                          </span>
                        )}
                      </div>
                      <p className="font-body text-sm text-darkBrown/75">
                        {item.variantName}
                      </p>
                      {item.modifiers.length > 0 && (
                        <p className="font-body text-sm text-darkBrown/75">
                          + {item.modifiers.map((m) => m.name).join(', ')}
                        </p>
                      )}
                      {item.notes && (
                        <p className="font-body text-xs italic text-darkBrown/65">
                          Note: {item.notes}
                        </p>
                      )}
                    </div>
                    <p className="font-label text-lg text-darkBrown shrink-0">
                      {formatPrice(lineTotal)}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-hairline/80">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                        aria-label={`Decrease quantity of ${item.productName}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-hairline bg-white text-darkBrown hover:bg-warmWhite transition-colors"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-[32px] text-center font-label text-base text-darkBrown">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                        disabled={item.unavailable}
                        aria-label={`Increase quantity of ${item.productName}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-hairline bg-white text-darkBrown hover:bg-warmWhite disabled:opacity-40 transition-colors"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.cartKey)}
                      aria-label={`Remove ${item.productName}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill text-darkBrown/60 hover:text-red-700 hover:bg-white transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-hairline bg-white px-5 py-4 space-y-3">
            {hasUnavailable && (
              <p className="rounded-faq border border-red-200 bg-red-50 px-3 py-2 font-body text-sm text-red-800">
                Please remove sold-out items before proceeding to checkout.
              </p>
            )}
            <div className="flex items-center justify-between">
              <span className="font-label text-lg uppercase text-darkBrown/80">
                Subtotal
              </span>
              <span className="font-heading text-xl text-darkBrown">
                {formatPrice(subtotal)}
              </span>
            </div>
            <p className="font-body text-xs text-darkBrown/65">
              Taxes and delivery fee (if applicable) are calculated at checkout.
            </p>
            {hasUnavailable ? (
              <button
                type="button"
                disabled
                className="flex w-full min-h-[48px] items-center justify-center rounded-pill bg-hairline font-label text-lg uppercase tracking-wider text-darkBrown/50 cursor-not-allowed"
              >
                Remove Sold-Out Items
              </button>
            ) : (
              <Link
                href="/checkout"
                onClick={closeCart}
                className="flex w-full min-h-[48px] items-center justify-center rounded-pill bg-primary px-6 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark border border-transparent hover:border-darkBrown/20"
              >
                Proceed to Checkout
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
