'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Coffee,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import type { OnlineFulfillmentType } from '@fizz-and-brew/shared';
import {
  ApiError,
  resolveAssetUrl,
  submitPublicOrder,
} from '@/lib/api';
import { DEFAULT_BUDDY_SALES_CONFIG } from '@/lib/buddySalesConfig';
import {
  getPairingsForCart,
  recordBuddyConversion,
  type BuddyRecommendation,
} from '@/lib/buddySalesEngine';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref, formatPrice } from '@/lib/format';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    subtotal,
    guestDetails,
    isHydrated,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    addRecentOrder,
    saveGuestDetails,
    reconcileWithMenu,
  } = useCart();
  const { publicConfig, menuCategories, refreshPublicConfig } = useCartUI();

  const [fulfillmentType, setFulfillmentType] = useState<OnlineFulfillmentType>('PICKUP');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [hasPrefilled, setHasPrefilled] = useState(false);

  const [reconcileNotice, setReconcileNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());

  // Prefill saved guest info once hydrated
  useEffect(() => {
    if (!isHydrated || hasPrefilled) return;
    setCustomerName(guestDetails.customerName ?? '');
    setCustomerPhone(guestDetails.customerPhone ?? '');
    setDeliveryAddress(guestDetails.deliveryAddress ?? '');
    setDeliveryNotes(guestDetails.deliveryNotes ?? '');
    setHasPrefilled(true);
  }, [isHydrated, hasPrefilled, guestDetails]);

  // Refresh publicConfig once on checkout mount so delivery fee & store status are live
  useEffect(() => {
    void refreshPublicConfig({ cache: 'no-store' });
  }, [refreshPublicConfig]);

  // Reconcile cart once against fresh context menu without duplicating mount fetches
  const hasReconciledRef = useRef(false);
  useEffect(() => {
    if (!isHydrated || hasReconciledRef.current || menuCategories.length === 0) return;
    hasReconciledRef.current = true;
    const res = reconcileWithMenu(menuCategories);
    if (res.unavailableCount > 0) {
      setReconcileNotice(
        `${res.unavailableCount} item(s) in your cart are currently sold out. Please remove them below to continue.`
      );
    } else if (res.updatedCount > 0) {
      setReconcileNotice('Cart prices were refreshed to match the live cafe menu.');
    }
  }, [isHydrated, menuCategories, reconcileWithMenu]);

  const hasUnavailable = items.some((i) => i.unavailable);
  const isStoreClosed = publicConfig !== null && (!publicConfig.isOpen || publicConfig.isPaused);
  const phoneHref = formatPhoneHref(publicConfig?.cafePhone);

  const freeDeliveryThresholdRs = Number(publicConfig?.buddyConfig?.freeDeliveryThresholdRs ?? 0);
  const flatDeliveryFee = Number(publicConfig?.flatDeliveryFee ?? 0);
  const qualifiesForFreeDelivery =
    freeDeliveryThresholdRs > 0 && subtotal >= freeDeliveryThresholdRs;
  const deliveryFee =
    fulfillmentType === 'DELIVERY'
      ? qualifiesForFreeDelivery
        ? 0
        : flatDeliveryFee
      : 0;

  const checkoutAddOns = useMemo(() => {
    if (isStoreClosed || hasUnavailable || items.length === 0 || menuCategories.length === 0) {
      return [];
    }
    const cartText = items.map((i) => i.productName.toLowerCase()).join(' ');
    const hasDrink = DEFAULT_BUDDY_SALES_CONFIG.drinkKeywords.some((kw) =>
      cartText.includes(kw)
    );
    const hasDessert = DEFAULT_BUDDY_SALES_CONFIG.dessertKeywords.some((kw) =>
      cartText.includes(kw)
    );
    if (!hasDrink || hasDessert) return [];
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
  }, [isStoreClosed, hasUnavailable, items, menuCategories, publicConfig?.buddyConfig]);

  const handleQuickAddOn = (rec: BuddyRecommendation) => {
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
  const { taxableSubtotal, hasNonTaxableItems } = useMemo(() => {
    let taxableSub = 0;
    let hasNonTax = false;
    for (const item of items) {
      if (item.unavailable) continue;
      const unitWithMods =
        item.unitPrice +
        item.modifiers.reduce((s, m) => s + m.extraPrice, 0);
      const line = unitWithMods * item.quantity;
      if (item.isTaxable === false) {
        hasNonTax = true;
      } else {
        taxableSub += line;
      }
    }
    return { taxableSubtotal: Math.round(taxableSub * 100) / 100, hasNonTaxableItems: hasNonTax };
  }, [items]);
  const estimatedTax =
    publicConfig?.taxEnabled && publicConfig.taxRate > 0 && taxableSubtotal > 0
      ? Math.round((taxableSubtotal * publicConfig.taxRate) / 100)
      : 0;
  const estimatedTotal = useMemo(
    () => subtotal + estimatedTax + deliveryFee,
    [subtotal, estimatedTax, deliveryFee]
  );

  const submittingRef = useRef(false);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;
    setFormError(null);

    if (items.length === 0) {
      setFormError('Your cart is empty.');
      return;
    }
    if (hasUnavailable) {
      setFormError('Please remove sold-out items before placing your order.');
      return;
    }
    if (isStoreClosed) {
      setFormError('Online ordering is currently closed or paused.');
      return;
    }

    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim().replace(/[\s-]+/g, '');
    const cleanAddress = deliveryAddress.trim();
    const cleanNotes = deliveryNotes.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^(\+92|0)?3\d{9}$/.test(cleanPhone)) {
      setFormError('Please enter a valid Pakistani mobile number (e.g., 03001234567).');
      return;
    }
    if (fulfillmentType === 'DELIVERY' && cleanAddress.length < 5) {
      setFormError('Please enter a delivery address (at least 5 characters).');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const created = await submitPublicOrder({
        fulfillmentType,
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? cleanAddress : undefined,
        deliveryNotes: fulfillmentType === 'DELIVERY' && cleanNotes ? cleanNotes : undefined,
        promoCode:
          publicConfig?.couponsEnabled && promoCode.trim().length > 0
            ? promoCode.trim()
            : undefined,
        idempotencyKey: idempotencyKeyRef.current,
        items: items.map((item) => ({
          productVariantId: item.productVariantId,
          quantity: item.quantity,
          modifierIds: item.modifiers.map((m) => m.modifierId),
          notes: item.notes,
          addedViaBuddy: Boolean(item.addedViaBuddy),
        })),
      });

      saveGuestDetails({
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryAddress: cleanAddress,
        deliveryNotes: cleanNotes,
      });

      addRecentOrder({
        orderNumber: created.orderNumber,
        fulfillmentType: created.fulfillmentType,
        grandTotal: created.grandTotal,
        createdAt: new Date().toISOString(),
      });

      clearCart();
      idempotencyKeyRef.current = createIdempotencyKey();
      router.push(`/track/${encodeURIComponent(created.orderNumber)}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to place order right now. Please try again.');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-content px-5 tablet:px-[30px] py-16">
        <p className="font-label text-xl uppercase text-darkBrown/70">
          Loading checkout...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full bg-white pb-16">
      {/* Header */}
      <section className="bg-darkBrown text-textOnDark py-10 border-b border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-2">
          <Link
            href="/#menu"
            className="inline-flex min-h-[44px] items-center gap-2 font-label text-sm uppercase tracking-wider text-primary hover:text-textOnDark transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Menu</span>
          </Link>
          <h1 className="font-heading text-3xl tablet:text-5xl uppercase text-textOnDark">
            CHECKOUT
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-content px-5 tablet:px-[30px] pt-8 space-y-6">
        {/* Closed / Paused Banner */}
        {isStoreClosed && (
          <div className="rounded-card border border-amber-300 bg-amber-50 p-4 flex flex-col tablet:flex-row tablet:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" />
              <div>
                <p className="font-label text-lg uppercase text-amber-950">
                  {publicConfig?.isPaused
                    ? 'Online Ordering Temporarily Paused'
                    : 'Cafe Is Currently Closed'}
                </p>
                <p className="font-body text-sm text-amber-900">
                  Online checkout is unavailable until the cafe opens its next shift.
                </p>
              </div>
            </div>
            {publicConfig?.cafePhone && phoneHref && (
              <a
                href={phoneHref}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill bg-darkBrown px-5 font-label text-sm uppercase tracking-wider text-textOnDark shrink-0"
              >
                <Phone className="h-4 w-4" />
                <span>Call {publicConfig.cafePhone}</span>
              </a>
            )}
          </div>
        )}

        {/* Reconcile Notice */}
        {reconcileNotice && (
          <div className="rounded-faq border border-hairline bg-warmWhite px-4 py-3 font-body text-sm text-darkBrown">
            {reconcileNotice}
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-card border border-hairline bg-warmWhite p-10 text-center space-y-4">
            <ShoppingBag className="mx-auto h-10 w-10 text-darkBrown/40" />
            <h2 className="font-label text-2xl uppercase text-darkBrown">
              Your cart is empty
            </h2>
            <p className="font-body text-base text-darkBrown/75">
              Add drinks or snacks from our live menu before checking out.
            </p>
            <Link
              href="/#menu"
              className="inline-flex min-h-[48px] items-center justify-center rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown"
            >
              Browse Live Menu
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 tablet:grid-cols-12 gap-8 items-start"
          >
            {/* Left Column: Guest Form */}
            <div className="tablet:col-span-7 space-y-6">
              {/* Fulfillment Toggle */}
              <div className="rounded-card border border-hairline bg-warmWhite p-5 space-y-3">
                <h2 className="font-label text-xl uppercase text-darkBrown">
                  1. Fulfillment Method
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('PICKUP')}
                    className={`flex min-h-[52px] items-center justify-center gap-2 rounded-card border px-4 font-label text-base uppercase tracking-wider transition-colors ${fulfillmentType === 'PICKUP'
                        ? 'border-darkBrown bg-darkBrown text-textOnDark'
                        : 'border-hairline bg-white text-darkBrown hover:border-darkBrown/40'
                      }`}
                  >
                    <Store className="h-4 w-4" />
                    <span>Counter Pickup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('DELIVERY')}
                    className={`flex min-h-[52px] items-center justify-center gap-2 rounded-card border px-4 font-label text-base uppercase tracking-wider transition-colors ${fulfillmentType === 'DELIVERY'
                        ? 'border-darkBrown bg-darkBrown text-textOnDark'
                        : 'border-hairline bg-white text-darkBrown hover:border-darkBrown/40'
                      }`}
                  >
                    <Truck className="h-4 w-4" />
                    <span>Delivery</span>
                  </button>
                </div>
              </div>

              {/* Contact Details */}
              <div className="rounded-card border border-hairline bg-warmWhite p-5 space-y-4">
                <h2 className="font-label text-xl uppercase text-darkBrown">
                  2. Your Contact Details
                </h2>

                <div className="space-y-1.5">
                  <label
                    htmlFor="customerName"
                    className="block font-label text-base uppercase text-darkBrown"
                  >
                    Full Name *
                  </label>
                  <input
                    id="customerName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Hamza Ali"
                    className="w-full min-h-[48px] rounded-faq border border-hairline bg-white px-4 font-body text-base text-darkBrown placeholder:text-darkBrown/45 focus:border-darkBrown focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="customerPhone"
                    className="block font-label text-base uppercase text-darkBrown"
                  >
                    Mobile Number *
                  </label>
                  <input
                    id="customerPhone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="03001234567"
                    className="w-full min-h-[48px] rounded-faq border border-hairline bg-white px-4 font-body text-base text-darkBrown placeholder:text-darkBrown/45 focus:border-darkBrown focus:outline-none"
                  />
                  <p className="font-body text-xs text-darkBrown/65">
                    Pakistani mobile format (e.g. 03001234567 or +923001234567).
                  </p>
                </div>

                {fulfillmentType === 'DELIVERY' && (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="deliveryAddress"
                        className="block font-label text-base uppercase text-darkBrown"
                      >
                        Delivery Address *
                      </label>
                      <textarea
                        id="deliveryAddress"
                        required
                        minLength={5}
                        maxLength={300}
                        rows={3}
                        autoComplete="street-address"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="House/Flat #, Street, Block / Sector, Landmark..."
                        className="w-full rounded-faq border border-hairline bg-white px-4 py-3 font-body text-base text-darkBrown placeholder:text-darkBrown/45 focus:border-darkBrown focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="deliveryNotes"
                        className="block font-label text-base uppercase text-darkBrown"
                      >
                        Delivery Notes (Optional)
                      </label>
                      <input
                        id="deliveryNotes"
                        type="text"
                        maxLength={250}
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        placeholder="Gate code, call upon arrival, etc."
                        className="w-full min-h-[48px] rounded-faq border border-hairline bg-white px-4 font-body text-base text-darkBrown placeholder:text-darkBrown/45 focus:border-darkBrown focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Promo Code (Only when couponsEnabled) */}
              {publicConfig?.couponsEnabled && (
                <div className="rounded-card border border-hairline bg-warmWhite p-5 space-y-2">
                  <label
                    htmlFor="promoCode"
                    className="block font-label text-xl uppercase text-darkBrown"
                  >
                    Promo Code (Optional)
                  </label>
                  <input
                    id="promoCode"
                    type="text"
                    maxLength={40}
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Enter promo code"
                    className="w-full min-h-[48px] rounded-faq border border-hairline bg-white px-4 font-label text-base uppercase tracking-wider text-darkBrown placeholder:text-darkBrown/45 focus:border-darkBrown focus:outline-none"
                  />
                  <p className="font-body text-xs text-darkBrown/65">
                    Valid promo discounts are applied automatically on the server when
                    your order is confirmed.
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: Order Summary */}
            <div className="tablet:col-span-5 rounded-card border border-hairline bg-warmWhite p-5 space-y-5">
              <h2 className="font-label text-xl uppercase text-darkBrown">
                Order Summary
              </h2>

              <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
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
                      className={`rounded-faq border p-3 ${item.unavailable
                          ? 'border-red-300 bg-red-50'
                          : 'border-hairline bg-white'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {itemThumb ? (
                            <img
                              src={itemThumb}
                              alt={item.productName}
                              loading="lazy"
                              className="h-10 w-10 rounded-lg object-cover border border-hairline shrink-0"
                            />
                          ) : (
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#2B180D] text-primary/70 border border-hairline shrink-0">
                              <Coffee className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-label text-base uppercase text-darkBrown">
                              {item.quantity}x {item.productName}
                            </p>
                            {item.addedViaBuddy && (
                              <span
                                title="Recommended by BrewBuddy"
                                className="inline-flex items-center gap-1 rounded-pill border border-pink-300 bg-pink-50 px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-pink-700"
                              >
                                <Bot className="h-3 w-3 shrink-0" />
                                Buddy
                              </span>
                            )}
                          </div>
                          <p className="font-body text-xs text-darkBrown/70">
                            {item.variantName}
                            {item.modifiers.length > 0
                              ? ` · + ${item.modifiers.map((m) => m.name).join(', ')}`
                              : ''}
                            {item.isTaxable === false && (
                              <span className="ml-1.5 inline-flex items-center px-1.5 py-0.2 rounded border border-hairline bg-cream text-[10px] font-label uppercase text-darkBrown/70">
                                No Tax
                              </span>
                            )}
                          </p>
                          {item.unavailable && (
                            <p className="font-label text-xs uppercase text-red-700 mt-1">
                              Sold Out — Remove to continue
                            </p>
                          )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span className="font-label text-base text-darkBrown">
                            {formatPrice(lineTotal)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.productName}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown transition-colors"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[18px] text-center font-label text-xs text-darkBrown">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                              disabled={item.unavailable}
                              aria-label={`Increase quantity of ${item.productName}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown disabled:opacity-40 transition-colors"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(item.cartKey)}
                              aria-label={`Remove ${item.productName}`}
                              title="Remove item"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-darkBrown/55 hover:text-red-700 hover:bg-red-50 transition-colors ml-0.5"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {checkoutAddOns.length > 0 && (
                <div className="rounded-faq border-2 border-pink-400 bg-gradient-to-br from-pink-50 via-rose-50 to-pink-100/70 p-3 space-y-2.5 ring-2 ring-pink-300/60 shadow-[0_0_20px_rgba(236,72,153,0.24)]">
                  <p className="flex items-center gap-1.5 rounded-faq border border-pink-200 bg-pink-100/85 px-2.5 py-1.5 font-label text-xs uppercase tracking-wider text-pink-800">
                    <Sparkles className="h-3.5 w-3.5 text-pink-600 shrink-0" />
                    <span>BrewBuddy · Forgot a bite?</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {checkoutAddOns.map((rec) => {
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
                            onClick={() => handleQuickAddOn(rec)}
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

              <div className="space-y-2 border-t border-hairline pt-4 font-body text-base text-darkBrown">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {hasNonTaxableItems && (
                  <div className="flex justify-between text-darkBrown/80">
                    <span>Taxable</span>
                    <span>{formatPrice(taxableSubtotal)}</span>
                  </div>
                )}
                {publicConfig?.taxEnabled && publicConfig.taxRate > 0 && (
                  <div className="flex justify-between text-darkBrown/80">
                    <span>Estimated Tax ({publicConfig.taxRate}%)</span>
                    <span>{formatPrice(estimatedTax)}</span>
                  </div>
                )}
                {fulfillmentType === 'DELIVERY' && (
                  <div className="flex justify-between text-darkBrown/80">
                    <span>Delivery Fee</span>
                    <span>
                      {deliveryFee > 0
                        ? formatPrice(deliveryFee)
                        : qualifiesForFreeDelivery
                          ? 'Free (Unlocked!)'
                          : 'Free'}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-hairline pt-3 font-heading text-xl text-darkBrown">
                  <span>Estimated Total</span>
                  <span>{formatPrice(estimatedTotal)}</span>
                </div>
              </div>

              {formError && (
                <div className="rounded-faq border border-red-200 bg-red-50 px-4 py-3 font-body text-sm text-red-800">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isStoreClosed || hasUnavailable}
                className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-pill bg-primary px-6 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 disabled:bg-hairline disabled:text-darkBrown/45 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>
                  {isSubmitting
                    ? 'Placing Order...'
                    : `Place ${fulfillmentType === 'PICKUP' ? 'Pickup' : 'Delivery'} Order`}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
