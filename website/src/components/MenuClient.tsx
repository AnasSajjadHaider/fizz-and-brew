'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Coffee, Phone, RefreshCw, AlertTriangle, X, Sparkles } from 'lucide-react';
import {
  fetchWebsiteMenu,
  resolveAssetUrl,
  type WebsiteCategoryDTO,
  type WebsiteProductDTO,
} from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref, formatPrice } from '@/lib/format';
import { ProductModal } from '@/components/ProductModal';
import { StickyMobileCartBar } from '@/components/StickyMobileCartBar';

interface MenuClientProps {
  initialCategories: WebsiteCategoryDTO[];
  initialFetchFailed: boolean;
  embedded?: boolean;
}

export function MenuClient({
  initialCategories,
  initialFetchFailed,
  embedded = false,
}: MenuClientProps) {
  const { reconcileWithMenu, isHydrated, recentOrders, items } = useCart();
  const { publicConfig, openCart } = useCartUI();

  const [categories, setCategories] = useState<WebsiteCategoryDTO[]>(initialCategories);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('ALL');
  const [selectedProduct, setSelectedProduct] = useState<WebsiteProductDTO | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loadError, setLoadError] = useState(initialFetchFailed);
  const [reconcileNotice, setReconcileNotice] = useState<string | null>(null);
  const [dismissedWelcomeBack, setDismissedWelcomeBack] = useState(false);
  const [domHighlightedIds, setDomHighlightedIds] = useState<Set<string>>(() => new Set());
  const [domSuggestedIds, setDomSuggestedIds] = useState<Set<string>>(() => new Set());
  const [eventHighlightedIds, setEventHighlightedIds] = useState<Set<string>>(() => new Set());

  const menuTopRef = useRef<HTMLDivElement | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  const applyCartReconciliation = (menuCategories: WebsiteCategoryDTO[]) => {
    const res = reconcileWithMenu(menuCategories);
    if (res.unavailableCount > 0) {
      setReconcileNotice(
        `${res.unavailableCount} item(s) in your cart just sold out. Open your cart to review.`
      );
    } else if (res.updatedCount > 0) {
      setReconcileNotice('Your cart prices were updated to match the live menu.');
    }
  };

  const syncLiveMenu = async () => {
    setIsSyncing(true);
    setLoadError(false);
    try {
      const data = await fetchWebsiteMenu();
      setCategories(data.categories);
      if (isHydrated) {
        applyCartReconciliation(data.categories);
      }
    } catch {
      if (categories.length === 0) {
        setLoadError(true);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!isHydrated) return;
    if (initialCategories.length === 0) {
      void syncLiveMenu();
    } else {
      applyCartReconciliation(initialCategories);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated]);

  const visibleCategories = useMemo(
    () => categories.filter((cat) => cat.products.length > 0),
    [categories]
  );

  // Auto-center the active category pill inside the horizontal tab bar
  useEffect(() => {
    const container = tabListRef.current;
    const btn = tabRefs.current[activeCategoryId];
    if (!container || !btn) return;
    const targetLeft =
      btn.offsetLeft - container.clientWidth / 2 + btn.clientWidth / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    });
  }, [activeCategoryId]);

  // Scroll-spy: highlight whichever category section is currently in view
  useEffect(() => {
    if (visibleCategories.length === 0) return;
    let rafId = 0;

    const updateActiveOnScroll = () => {
      rafId = 0;
      if (isProgrammaticScrollRef.current) return;

      // Sticky bar sits at top-[68px] (~68px navbar + ~70px bar + buffer)
      const thresholdY = 160;
      let currentId = 'ALL';

      for (const cat of visibleCategories) {
        const el = sectionRefs.current[cat.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= thresholdY && rect.bottom > thresholdY - 40) {
          currentId = cat.id;
        }
      }

      setActiveCategoryId((prev) => (prev === currentId ? prev : currentId));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateActiveOnScroll);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [visibleCategories]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  // Track BrewBuddy tour/suggestion highlights from DOM classes/attributes and custom events
  useEffect(() => {
    const container = menuTopRef.current;
    if (!container) return;

    const setsEqual = (a: Set<string>, b: Set<string>) => {
      if (a.size !== b.size) return false;
      for (const item of a) {
        if (!b.has(item)) return false;
      }
      return true;
    };

    const syncFromDom = () => {
      const nextHighlighted = new Set<string>();
      const nextSuggested = new Set<string>();
      const cards = container.querySelectorAll<HTMLElement>('[data-buddy-product-id]');
      cards.forEach((el) => {
        const id = el.dataset.buddyProductId;
        if (!id) return;
        if (el.classList.contains('brew-buddy-card-highlight')) {
          nextHighlighted.add(id);
        }
        if (el.dataset.buddySuggested === 'true') {
          nextSuggested.add(id);
        }
      });
      setDomHighlightedIds((prev) => (setsEqual(prev, nextHighlighted) ? prev : nextHighlighted));
      setDomSuggestedIds((prev) => (setsEqual(prev, nextSuggested) ? prev : nextSuggested));
    };

    syncFromDom();

    const observer = new MutationObserver(() => {
      syncFromDom();
    });
    observer.observe(container, {
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'data-buddy-suggested'],
    });

    const handleBuddyEvent = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown> | undefined>).detail;
      if (!detail) {
        setEventHighlightedIds(new Set());
        return;
      }

      const ids = new Set<string>();
      if (typeof detail.productId === 'string' && detail.productId) {
        ids.add(detail.productId);
      }
      if (Array.isArray(detail.productIds)) {
        for (const id of detail.productIds) {
          if (typeof id === 'string' && id) ids.add(id);
        }
      }
      if (Array.isArray(detail.items)) {
        for (const item of detail.items) {
          if (item && typeof item === 'object') {
            const rec = item as { productId?: unknown; product?: { id?: unknown } };
            if (typeof rec.productId === 'string' && rec.productId) {
              ids.add(rec.productId);
            } else if (rec.product && typeof rec.product.id === 'string' && rec.product.id) {
              ids.add(rec.product.id);
            }
          }
        }
      }

      setEventHighlightedIds((prev) => (setsEqual(prev, ids) ? prev : ids));
    };

    window.addEventListener('brewbuddy:highlight', handleBuddyEvent);
    window.addEventListener('brewbuddy:suggestions', handleBuddyEvent);

    return () => {
      observer.disconnect();
      window.removeEventListener('brewbuddy:highlight', handleBuddyEvent);
      window.removeEventListener('brewbuddy:suggestions', handleBuddyEvent);
    };
  }, []);

  const handleSelectCategory = (categoryId: string) => {
    setActiveCategoryId(categoryId);
    isProgrammaticScrollRef.current = true;
    if (scrollTimeoutRef.current !== null) {
      window.clearTimeout(scrollTimeoutRef.current);
    }

    const targetEl =
      categoryId === 'ALL' ? menuTopRef.current : sectionRefs.current[categoryId];
    if (targetEl) {
      const stickyOffset = 148;
      const top =
        targetEl.getBoundingClientRect().top + window.scrollY - stickyOffset;
      window.scrollTo({
        top: Math.max(0, top),
        behavior: 'smooth',
      });
    }

    scrollTimeoutRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 650);
  };

  const isStoreClosed = publicConfig !== null && (!publicConfig.isOpen || publicConfig.isPaused);
  const phoneHref = formatPhoneHref(publicConfig?.cafePhone);
  const latestOrder = recentOrders[0] ?? null;
  const showWelcomeBack =
    isHydrated &&
    !dismissedWelcomeBack &&
    latestOrder !== null &&
    items.length === 0 &&
    !isStoreClosed;

  return (
    <div className={embedded ? 'w-full pb-4' : 'w-full bg-logo-pattern-toasted pb-24 tablet:pb-16'}>
      {/* Header Banner */}
      {!embedded && (
        <section className="bg-darkBrown text-textOnDark py-10 tablet:py-14 border-b border-textOnDark/15">
          <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-3">
            <p className="font-label text-base uppercase tracking-widest text-primary">
              Live Cafe Menu
            </p>
            <h1 className="font-heading text-3xl tablet:text-5xl uppercase text-textOnDark">
              CRAFT BREWS &amp; FIZZ
            </h1>
            <p className="font-body text-base tablet:text-lg text-textOnDark/85 max-w-headingBlock">
              Tap any drink or bite to customize size, milk, or fizz add-ons.
            </p>
          </div>
        </section>
      )}

      <div ref={menuTopRef} className="mx-auto max-w-content px-5 tablet:px-[30px] pt-4 space-y-6">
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
                  You can browse our menu now, and checkout will reopen as soon as the
                  next cafe shift starts.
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

        {/* Welcome Back Repeat-Order Nudge */}
        {showWelcomeBack && latestOrder && (
          <div className="rounded-faq border border-[#DCC6A8] bg-[#FCF6EA] px-4 py-2.5 flex items-center justify-between gap-3">
            <p className="font-body text-sm text-darkBrown">
              Welcome back — Last order{' '}
              <span className="font-label uppercase">#{latestOrder.orderNumber}</span>{' '}
              ({formatPrice(latestOrder.grandTotal)})
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href={`/track/${encodeURIComponent(latestOrder.orderNumber)}`}
                className="inline-flex min-h-[36px] items-center rounded-pill bg-primary px-3.5 font-label text-xs uppercase tracking-wider text-darkBrown hover:bg-darkBrown hover:text-textOnDark transition-colors"
              >
                View Order
              </Link>
              <button
                type="button"
                onClick={() => setDismissedWelcomeBack(true)}
                aria-label="Dismiss welcome back notice"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-pill text-darkBrown/60 hover:bg-warmWhite hover:text-darkBrown transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Reconcile Notice */}
        {reconcileNotice && (
          <div className="rounded-faq border border-hairline bg-warmWhite px-4 py-3 flex items-center justify-between gap-3">
            <p className="font-body text-sm text-darkBrown">{reconcileNotice}</p>
            <button
              type="button"
              onClick={openCart}
              className="min-h-[44px] rounded-pill bg-primary px-4 font-label text-xs uppercase text-darkBrown shrink-0"
            >
              View Cart
            </button>
          </div>
        )}

        {/* Sticky Category Tabs (pins right under fixed 68px Navbar) */}
        <div className="sticky top-[68px] z-30 -mx-5 tablet:-mx-[30px] px-5 tablet:px-[30px] py-3 bg-[#F4E6CE]/95 backdrop-blur-md border-b border-[#D6BE9E]/80 shadow-[0_6px_18px_-8px_rgba(42,23,11,0.16)]">
          <div
            ref={tabListRef}
            className="flex items-center gap-1.5 tablet:gap-2 overflow-x-auto overscroll-x-contain touch-pan-x no-scrollbar"
            role="tablist"
            aria-label="Menu categories"
          >
            <button
              ref={(el) => {
                tabRefs.current['ALL'] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeCategoryId === 'ALL'}
              onClick={() => handleSelectCategory('ALL')}
              className={`min-h-[36px] tablet:min-h-[44px] shrink-0 rounded-pill px-3.5 tablet:px-5 font-label text-xs tablet:text-base uppercase tracking-wider transition-all ${activeCategoryId === 'ALL'
                ? 'bg-gradient-to-b from-[#462A19] to-[#2D190D] text-textOnDark shadow-[0_4px_12px_-2px_rgba(42,23,11,0.35)] ring-1 ring-primary/30'
                : 'border border-[#D7C2A5] bg-[#FBF4E6] text-darkBrown shadow-[0_2px_6px_-2px_rgba(42,23,11,0.08)] hover:border-darkBrown/45 hover:bg-[#FFF9EE]'
                }`}
            >
              All Items
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                ref={(el) => {
                  tabRefs.current[cat.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={activeCategoryId === cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={`min-h-[36px] tablet:min-h-[44px] shrink-0 rounded-pill px-3.5 tablet:px-5 font-label text-xs tablet:text-base uppercase tracking-wider transition-all ${activeCategoryId === cat.id
                  ? 'bg-gradient-to-b from-[#462A19] to-[#2D190D] text-textOnDark shadow-[0_4px_12px_-2px_rgba(42,23,11,0.35)] ring-1 ring-primary/30'
                  : 'border border-[#D7C2A5] bg-[#FBF4E6] text-darkBrown shadow-[0_2px_6px_-2px_rgba(42,23,11,0.08)] hover:border-darkBrown/45 hover:bg-[#FFF9EE]'
                  }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Error / Empty / Menu Grid */}
        {loadError && categories.length === 0 ? (
          <div className="rounded-card border border-hairline bg-warmWhite p-10 text-center space-y-4">
            <p className="font-label text-xl uppercase text-darkBrown">
              Unable to load live menu right now
            </p>
            <p className="font-body text-base text-darkBrown/75">
              Please check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => void syncLiveMenu()}
              disabled={isSyncing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-pill bg-primary px-6 font-label text-base uppercase text-darkBrown"
            >
              <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Retry</span>
            </button>
          </div>
        ) : visibleCategories.length === 0 ? (
          <div className="rounded-card border border-hairline bg-warmWhite p-10 text-center space-y-3">
            <p className="font-label text-xl uppercase text-darkBrown">
              No menu items available
            </p>
            <p className="font-body text-base text-darkBrown/75">
              Please check back shortly.
            </p>
          </div>
        ) : (
          <div className="space-y-12 pt-2">
            {visibleCategories.map((cat) => {
              const customBanner = cat.bannerImageUrl
                ? resolveAssetUrl(cat.bannerImageUrl)
                : null;
              const bannerImage =
                customBanner ??
                (cat.products.find((p) => p.imageUrl)?.imageUrl ?? null);
              return (
                <section
                  key={cat.id}
                  id={`menu-cat-${cat.id}`}
                  ref={(el) => {
                    sectionRefs.current[cat.id] = el;
                  }}
                  className="space-y-6 scroll-mt-[148px]"
                >
                  {customBanner ? (
                    <div className="relative overflow-hidden rounded-card border border-[#C9B08E] bg-warmWhite shadow-[0_12px_28px_-10px_rgba(42,23,11,0.28)]">
                      <img
                        src={customBanner}
                        alt={cat.name}
                        className="w-full h-auto block"
                      />
                    </div>
                  ) : (
                    <div className="relative flex min-h-[104px] tablet:min-h-[140px] items-center justify-between overflow-hidden rounded-card border border-[#4E2F1C] bg-gradient-to-r from-[#2B170C] via-[#3B2213] to-[#2B170C] px-5 tablet:px-10 py-4 shadow-[0_12px_28px_-10px_rgba(42,23,11,0.34),inset_0_1px_0_rgba(245,232,206,0.12)]">
                      {/* Left decorative accent */}
                      <div className="hidden tablet:flex w-[140px] items-center justify-start opacity-20 select-none pointer-events-none">
                        <img
                          src="/images/logo-icon.png"
                          alt=""
                          aria-hidden="true"
                          className="h-16 w-auto object-contain"
                        />
                      </div>

                      {/* Centered Category Title */}
                      <div className="flex-1 text-left tablet:text-center space-y-1.5">
                        <h2 className="font-label text-3xl tablet:text-5xl uppercase tracking-wider text-textOnDark leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.3)]">
                          {cat.name}
                        </h2>
                        <p className="font-label text-xs uppercase tracking-widest text-primary/90">
                          {cat.products.length}{' '}
                          {cat.products.length === 1 ? 'item' : 'items'}
                        </p>
                      </div>

                      {/* Right Category Banner Image / Placeholder Slot */}
                      <div className="flex w-[96px] tablet:w-[140px] shrink-0 items-center justify-end">
                        {bannerImage ? (
                          <div className="flex h-[84px] w-[84px] tablet:h-[116px] tablet:w-[116px] items-center justify-center overflow-hidden rounded-2xl bg-[#1F1008]/70 p-1.5 ring-1 ring-primary/25 shadow-[inset_0_2px_8px_rgba(0,0,0,0.45)]">
                            <img
                              src={bannerImage}
                              alt={cat.name}
                              className="h-full w-full rounded-xl object-cover select-none"
                            />
                          </div>
                        ) : (
                          <div className="flex h-[76px] w-[76px] tablet:h-[104px] tablet:w-[104px] items-center justify-center rounded-xl border border-dashed border-primary/30 bg-[#1F1008]/50">
                            <Coffee className="h-8 w-8 text-primary/40" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-5">
                    {cat.products.map((prod) => {
                      const defaultVar =
                        prod.variants.find((v) => v.isDefault) ?? prod.variants[0];
                      const minPrice = prod.variants.reduce(
                        (min, v) => (v.price < min ? v.price : min),
                        defaultVar?.price ?? 0
                      );
                      const soldOut =
                        !prod.isAvailable || prod.variants.every((v) => !v.isAvailable);
                      const isTourHighlighted = domHighlightedIds.has(prod.id);
                      const isBuddyHighlighted =
                        isTourHighlighted ||
                        domSuggestedIds.has(prod.id) ||
                        eventHighlightedIds.has(prod.id);

                      return (
                        <button
                          key={prod.id}
                          type="button"
                          data-buddy-product-id={prod.id}
                          onClick={() => setSelectedProduct(prod)}
                          className={`group relative flex w-full overflow-hidden rounded-card border text-left transition-all duration-200 ${
                            isTourHighlighted ? 'brew-buddy-card-highlight ' : ''
                          }${
                            isBuddyHighlighted
                              ? 'z-10 border-pink-500 ring-2 ring-pink-500 bg-gradient-to-br from-pink-50 via-[#FFF5F9] to-pink-100/75 shadow-[0_0_28px_4px_rgba(236,72,153,0.45),0_10px_24px_-6px_rgba(236,72,153,0.3)] -translate-y-0.5'
                              : soldOut
                                ? 'border-[#DFCBB0] bg-[#F6EBD7]/70 opacity-75 shadow-[0_2px_8px_-3px_rgba(42,23,11,0.06)]'
                                : 'border-[#DCC6A8] bg-gradient-to-br from-[#FCF6EA] via-[#FBF2E1] to-[#F4E6CE] shadow-[0_6px_18px_-6px_rgba(42,23,11,0.14),0_1px_3px_rgba(42,23,11,0.06),inset_0_1px_0_rgba(255,255,255,0.65)] hover:-translate-y-0.5 hover:border-[#C29E6E] hover:shadow-[0_14px_28px_-10px_rgba(42,23,11,0.22),0_4px_10px_-4px_rgba(42,23,11,0.10)]'
                          }`}
                        >
                          {isBuddyHighlighted && (
                            <span className="pointer-events-none absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-pink-500 px-2.5 py-0.5 font-label text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_2px_10px_rgba(236,72,153,0.5)]">
                              <Sparkles className="h-3 w-3" />
                              Buddy Pick
                            </span>
                          )}
                          <div className={`relative h-32 w-32 tablet:h-36 tablet:w-36 shrink-0 bg-gradient-to-br from-[#351E11] to-[#231208] p-2 flex items-center justify-center overflow-hidden border-r ${isBuddyHighlighted ? 'border-pink-300/80' : 'border-[#D6BE9E]/60'}`}>
                            <div className="relative h-full w-full overflow-hidden rounded-[10px] bg-[#2B180D] ring-1 ring-[#F5E8CE]/15 shadow-[inset_0_2px_8px_rgba(0,0,0,0.4)] flex items-center justify-center">
                              {prod.imageUrl ? (
                                <img
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              ) : (
                                <Coffee className="h-9 w-9 text-primary/40" />
                              )}
                            </div>
                            {soldOut && (
                              <span className="absolute left-3 top-3 rounded-pill bg-deepBrown/95 px-2.5 py-0.5 font-label text-xs uppercase text-textOnDark ring-1 ring-primary/30 shadow-sm">
                                Sold Out
                              </span>
                            )}
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-4 min-w-0">
                            <div className="space-y-1">
                              <h3 className={`font-heading text-base tablet:text-lg uppercase text-darkBrown leading-snug line-clamp-2 ${isBuddyHighlighted ? 'pr-24' : ''}`}>
                                {prod.name}
                              </h3>
                              {prod.description && (
                                <p className="font-body text-sm text-darkBrown/75 line-clamp-2">
                                  {prod.description}
                                </p>
                              )}
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <span className="font-label text-base tablet:text-lg text-darkBrown whitespace-nowrap">
                                {prod.variants.length > 1 ? 'From ' : ''}
                                {formatPrice(minPrice)}
                              </span>
                              <span className="inline-flex min-h-[34px] items-center rounded-pill bg-gradient-to-b from-[#E8C178] to-[#D6A64F] px-3.5 font-label text-xs uppercase tracking-wider text-darkBrown shadow-[0_2px_6px_-1px_rgba(59,35,20,0.22),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-200 group-hover:from-[#432717] group-hover:to-[#2B180C] group-hover:text-textOnDark">
                                {soldOut ? 'Sold Out' : 'Add'}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
      <StickyMobileCartBar />
    </div>
  );
}
