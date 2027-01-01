'use client';

import React, { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Bot, Minus, Plus, ShoppingBag, Sparkles, Trash2, Truck, X, AlertCircle, Coffee } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { resolveAssetUrl } from '@/lib/api';
import { DEFAULT_BUDDY_SALES_CONFIG } from '@/lib/buddySalesConfig';
import {
  getMostDemandingSuggestions,
  getPairingsForCart,
  recordBuddyConversion,
  type BuddyRecommendation,
} from '@/lib/buddySalesEngine';
import { formatPrice } from '@/lib/format';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

export function CartDrawer() {
  const { items, itemCount, subtotal, addItem, updateQuantity, removeItem, clearCart } = useCart();
  const { isCartOpen, closeCart, publicConfig, menuCategories } = useCartUI();

  useBodyScrollLock(isCartOpen);

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCart();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, closeCart]);

  const hasUnavailable = items.some((i) => i.unavailable);
  const isStoreClosed = publicConfig !== null && (!publicConfig.isOpen || publicConfig.isPaused);
  const flatDeliveryFee = Number(publicConfig?.flatDeliveryFee ?? 0);
  const freeDeliveryThresholdRs = Number(publicConfig?.buddyConfig?.freeDeliveryThresholdRs ?? 0);
  const qualifiesForFreeDelivery =
    freeDeliveryThresholdRs > 0 && subtotal >= freeDeliveryThresholdRs;
  const showFreeDeliveryBar =
    items.length > 0 && !hasUnavailable && !isStoreClosed && freeDeliveryThresholdRs > 0;
  const freeDeliveryRemaining = Math.max(0, Math.round(freeDeliveryThresholdRs - subtotal));
  const freeDeliveryPct =
    freeDeliveryThresholdRs > 0
      ? Math.min(100, Math.round((subtotal / freeDeliveryThresholdRs) * 100))
      : 0;

  const starterPicks = useMemo(() => {
    if (items.length > 0 || isStoreClosed || menuCategories.length === 0) return [];
    const adminTrending = publicConfig?.buddyConfig?.mostDemandingProductIds ?? [];
    const mixAuto = publicConfig?.buddyConfig?.mixAutoBestsellersInTrending === true;
    const priorityIds =
      adminTrending.length > 0 && !mixAuto
        ? adminTrending
        : [...adminTrending, ...(publicConfig?.bestsellerProductIds ?? publicConfig?.buddyConfig?.bestsellerProductIds ?? [])];
    return getMostDemandingSuggestions(
      menuCategories,
      DEFAULT_BUDDY_SALES_CONFIG,
      2,
      0,
      priorityIds,
      publicConfig?.buddyConfig?.excludedProductIds,
      {
        excludedCategoryIds: publicConfig?.buddyConfig?.excludedCategoryIds,
        strictPriorityOnly: adminTrending.length > 0 && !mixAuto,
      }
    );
  }, [items.length, isStoreClosed, menuCategories, publicConfig?.buddyConfig, publicConfig?.bestsellerProductIds]);

  const pairingPicks = useMemo(() => {
    if (items.length === 0 || hasUnavailable || isStoreClosed || menuCategories.length === 0) {
      return [];
    }
    return getPairingsForCart(menuCategories, items, {
      limit: 2,
      highMarginIds: publicConfig?.buddyConfig?.highMarginProductIds,
      clearanceIds: publicConfig?.buddyConfig?.clearanceProductIds,
      clearanceBadgeText: publicConfig?.buddyConfig?.clearanceBadgeText,
      bestsellerIds: publicConfig?.bestsellerProductIds ?? publicConfig?.buddyConfig?.bestsellerProductIds,
      upsellProductIds: publicConfig?.buddyConfig?.upsellProductIds,
      excludeProductIds: publicConfig?.buddyConfig?.excludedProductIds,
      excludedCategoryIds: publicConfig?.buddyConfig?.excludedCategoryIds,
    });
  }, [items, hasUnavailable, isStoreClosed, menuCategories, publicConfig?.buddyConfig, publicConfig?.bestsellerProductIds]);

  const handleQuickAdd = (rec: BuddyRecommendation) => {
    addItem({
      productId: rec.product.id,
      productName: rec.product.name,
      imageUrl: rec.product.imageUrl,
      productVariantId: rec.variant.id,
      variantName: rec.variant.name,
      unitPrice: rec.variant.price,
      quantity: 1,
      modifiers: [],
      addedViaBuddy: true,
    });
    recordBuddyConversion(rec.variant.price);
  };

  if (!isCartOpen) return null;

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
              {starterPicks.length > 0 && (
                <div className="w-full pt-4 border-t border-hairline text-left">
                  <div className="rounded-faq border-2 border-pink-400 bg-gradient-to-br from-pink-50 via-rose-50 to-pink-100/70 p-3 space-y-2.5 ring-2 ring-pink-300/60 shadow-[0_0_20px_rgba(236,72,153,0.24)]">
                    <p className="flex items-center gap-1.5 rounded-faq border border-pink-200 bg-pink-100/85 px-2.5 py-1.5 font-label text-xs uppercase tracking-wider text-pink-800">
                      <Sparkles className="h-3.5 w-3.5 text-pink-600 shrink-0" />
                      <span>BrewBuddy · Popular Starters</span>
                    </p>
                    <div className="space-y-2">
                      {starterPicks.map((rec) => {
                        const thumbUrl = resolveAssetUrl(rec.product.imageUrl);
                        return (
                          <div
                            key={rec.id}
                            className="flex items-center justify-between gap-2.5 rounded-faq border border-pink-200 bg-white px-2.5 py-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={rec.product.name}
                                  loading="lazy"
                                  className="h-10 w-10 rounded-lg object-cover border border-pink-200 shrink-0"
                                />
                              ) : (
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#2B180D] text-primary/70 border border-pink-200 shrink-0">
                                  <Coffee className="h-4 w-4" />
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="font-label text-sm uppercase text-darkBrown truncate">
                                  {rec.product.name}
                                </p>
                                <p className="font-body text-xs text-pink-800/80">
                                  {rec.variant.name} · {formatPrice(rec.variant.price)}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(rec)}
                              className="min-h-[34px] shrink-0 rounded-pill bg-pink-600 px-3 font-label text-xs uppercase tracking-wider text-[#FFFFFF] hover:bg-pink-700 transition-colors"
                            >
                              + Add
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {items.map((item) => {
                const modExtra = item.modifiers.reduce((s, m) => s + m.extraPrice, 0);
                const lineTotal = (item.unitPrice + modExtra) * item.quantity;
                const fallbackImg = menuCategories
                  .flatMap((c) => c.products)
                  .find((p) => p.id === item.productId)?.imageUrl;
                const itemThumb = resolveAssetUrl(item.imageUrl ?? fallbackImg);

                return (
                  <div
                    key={item.cartKey}
                    className={`rounded-card border p-4 transition-colors ${item.unavailable
                        ? 'border-red-300 bg-red-50/70'
                        : 'border-hairline bg-warmWhite'
                      }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      {itemThumb ? (
                        <img
                          src={itemThumb}
                          alt={item.productName}
                          loading="lazy"
                          className="h-12 w-12 rounded-xl object-cover border border-hairline shrink-0"
                        />
                      ) : (
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#2B180D] text-primary/70 border border-hairline shrink-0">
                          <Coffee className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-label text-lg uppercase text-darkBrown leading-tight">
                            {item.productName}
                          </h3>
                          {item.addedViaBuddy && (
                            <span
                              title="Recommended by BrewBuddy"
                              className="inline-flex items-center gap-1 rounded-pill border border-pink-300 bg-pink-50 px-2 py-0.5 font-label text-[10px] uppercase tracking-wider text-pink-700"
                            >
                              <Bot className="h-3 w-3 shrink-0" />
                              Buddy Pick
                            </span>
                          )}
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
              })}

              {pairingPicks.length > 0 && (
                <div className="rounded-faq border-2 border-pink-400 bg-gradient-to-br from-pink-50 via-rose-50 to-pink-100/70 p-3 space-y-2.5 ring-2 ring-pink-300/60 shadow-[0_0_20px_rgba(236,72,153,0.24)]">
                  <p className="flex items-center gap-1.5 rounded-faq border border-pink-200 bg-pink-100/85 px-2.5 py-1.5 font-label text-xs uppercase tracking-wider text-pink-800">
                    <Sparkles className="h-3.5 w-3.5 text-pink-600 shrink-0" />
                    <span>BrewBuddy · Pair it with</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {pairingPicks.map((rec) => {
                      const thumbUrl = resolveAssetUrl(rec.product.imageUrl);
                      return (
                        <div
                          key={rec.id}
                          className="flex flex-col justify-between gap-2 rounded-faq border border-pink-200 bg-white p-2.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={rec.product.name}
                                loading="lazy"
                                className="h-9 w-9 rounded-lg object-cover border border-pink-200 shrink-0"
                              />
                            ) : (
                              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#2B180D] text-primary/70 border border-pink-200 shrink-0">
                                <Coffee className="h-4 w-4" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="font-label text-xs uppercase text-darkBrown line-clamp-1">
                                {rec.product.name}
                              </p>
                              <p className="font-body text-xs text-pink-800/80">
                                {formatPrice(rec.variant.price)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(rec)}
                            className="min-h-[32px] w-full rounded-pill bg-pink-600 px-2.5 font-label text-xs uppercase tracking-wider text-[#FFFFFF] hover:bg-pink-700 transition-colors"
                          >
                            + Add
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-hairline bg-white px-5 py-4 space-y-3">
            {showFreeDeliveryBar && (
              <div className="rounded-faq border border-[#DCC6A8] bg-[#FCF6EA] px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-label text-xs uppercase tracking-wider text-darkBrown">
                  <span className="flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 shrink-0" />
                    {freeDeliveryRemaining === 0
                      ? 'Free Delivery Unlocked!'
                      : `Add ${formatPrice(freeDeliveryRemaining)} for Free Delivery`}
                  </span>
                  <span>{freeDeliveryPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-pill bg-hairline">
                  <div
                    className="h-full rounded-pill bg-darkBrown transition-all duration-300"
                    style={{ width: `${freeDeliveryPct}%` }}
                  />
                </div>
              </div>
            )}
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
            {flatDeliveryFee > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="font-body text-darkBrown/75">
                  Delivery Fee {freeDeliveryThresholdRs > 0 ? `(Free above ${formatPrice(freeDeliveryThresholdRs)})` : ''}
                </span>
                <span className="font-label text-sm uppercase text-darkBrown">
                  {qualifiesForFreeDelivery ? 'Free (Unlocked!)' : formatPrice(flatDeliveryFee)}
                </span>
              </div>
            )}
            <p className="font-body text-xs text-darkBrown/65">
              Taxes {flatDeliveryFee > 0 ? '(and delivery if applicable) ' : ''}calculated at checkout.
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
