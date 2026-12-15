'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Coffee, Phone, RefreshCw, Search, AlertTriangle } from 'lucide-react';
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
  const { reconcileWithMenu, isHydrated } = useCart();
  const { publicConfig, openCart } = useCartUI();

  const [categories, setCategories] = useState<WebsiteCategoryDTO[]>(initialCategories);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<WebsiteProductDTO | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loadError, setLoadError] = useState(initialFetchFailed);
  const [reconcileNotice, setReconcileNotice] = useState<string | null>(null);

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

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories
      .filter((cat) => activeCategoryId === 'ALL' || cat.id === activeCategoryId)
      .map((cat) => ({
        ...cat,
        products: cat.products.filter((prod) => {
          if (!q) return true;
          return (
            prod.name.toLowerCase().includes(q) ||
            (prod.description ?? '').toLowerCase().includes(q)
          );
        }),
      }))
      .filter((cat) => cat.products.length > 0);
  }, [categories, activeCategoryId, searchQuery]);

  const isStoreClosed = publicConfig !== null && (!publicConfig.isOpen || publicConfig.isPaused);
  const phoneHref = formatPhoneHref(publicConfig?.cafePhone);

  return (
    <div className={embedded ? 'w-full bg-white pb-4' : 'w-full bg-white pb-24 tablet:pb-16'}>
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

      <div className="mx-auto max-w-content px-5 tablet:px-[30px] pt-6 space-y-6">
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

        {/* Search & Category Tabs */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-darkBrown/50" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item..."
              className="w-full min-h-[48px] rounded-pill border border-hairline bg-warmWhite pl-12 pr-5 font-body text-base text-darkBrown placeholder:text-darkBrown/50 focus:border-darkBrown focus:outline-none"
            />
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
            role="tablist"
            aria-label="Menu categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategoryId === 'ALL'}
              onClick={() => setActiveCategoryId('ALL')}
              className={`min-h-[44px] shrink-0 rounded-pill px-5 font-label text-base uppercase tracking-wider transition-colors ${activeCategoryId === 'ALL'
                  ? 'bg-darkBrown text-textOnDark'
                  : 'border border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown/40'
                }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={activeCategoryId === cat.id}
                onClick={() => setActiveCategoryId(cat.id)}
                className={`min-h-[44px] shrink-0 rounded-pill px-5 font-label text-base uppercase tracking-wider transition-colors ${activeCategoryId === cat.id
                    ? 'bg-darkBrown text-textOnDark'
                    : 'border border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown/40'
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
        ) : filteredCategories.length === 0 ? (
          <div className="rounded-card border border-hairline bg-warmWhite p-10 text-center space-y-3">
            <p className="font-label text-xl uppercase text-darkBrown">
              No matching menu items
            </p>
            <p className="font-body text-base text-darkBrown/75">
              Try clearing your search or selecting another category.
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategoryId('ALL');
                }}
                className="inline-flex min-h-[44px] items-center rounded-pill bg-primary px-6 font-label text-base uppercase text-darkBrown"
              >
                Show All Items
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-12 pt-2">
            {filteredCategories.map((cat) => {
              const customBanner = cat.bannerImageUrl
                ? resolveAssetUrl(cat.bannerImageUrl)
                : null;
              const bannerImage =
                customBanner ??
                (cat.products.find((p) => p.imageUrl)?.imageUrl ?? null);
              return (
                <section key={cat.id} className="space-y-6">
                  {customBanner ? (
                    <div className="relative overflow-hidden rounded-card border border-hairline bg-warmWhite">
                      <img
                        src={customBanner}
                        alt={cat.name}
                        className="w-full h-[140px] tablet:h-[200px] object-cover"
                      />
                    </div>
                  ) : (
                    <div className="relative flex min-h-[104px] tablet:min-h-[140px] items-center justify-between overflow-hidden rounded-card border border-hairline bg-warmWhite px-5 tablet:px-10 py-4">
                      {/* Left decorative accent */}
                      <div className="hidden tablet:flex w-[140px] items-center justify-start opacity-20 select-none pointer-events-none">
                        <img
                          src="/images/logo-icon.png"
                          alt=""
                          aria-hidden="true"
                          className="h-16 w-auto object-contain brightness-0"
                        />
                      </div>

                      {/* Centered Category Title */}
                      <div className="flex-1 text-left tablet:text-center space-y-1">
                        <h2 className="font-label text-3xl tablet:text-5xl uppercase tracking-wider text-darkBrown leading-none">
                          {cat.name}
                        </h2>
                        <p className="font-label text-xs uppercase tracking-widest text-darkBrown/55">
                          {cat.products.length}{' '}
                          {cat.products.length === 1 ? 'item' : 'items'}
                        </p>
                      </div>

                      {/* Right Category Banner Image / Placeholder Slot */}
                      <div className="flex w-[96px] tablet:w-[140px] shrink-0 items-center justify-end">
                        {bannerImage ? (
                          <img
                            src={bannerImage}
                            alt={cat.name}
                            className="h-[80px] tablet:h-[116px] w-auto object-contain select-none"
                          />
                        ) : (
                          <div className="flex h-[76px] w-[76px] tablet:h-[104px] tablet:w-[104px] items-center justify-center rounded-xl border border-dashed border-darkBrown/20 bg-white/60">
                            <Coffee className="h-8 w-8 text-darkBrown/30" />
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

                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => setSelectedProduct(prod)}
                          className={`group flex w-full overflow-hidden rounded-card border text-left transition-colors ${soldOut
                              ? 'border-hairline bg-warmWhite/60 opacity-75'
                              : 'border-hairline bg-warmWhite hover:border-darkBrown/40'
                            }`}
                        >
                          <div className="relative h-32 w-32 tablet:h-36 tablet:w-36 shrink-0 bg-white border-r border-hairline flex items-center justify-center overflow-hidden">
                            {prod.imageUrl ? (
                              <img
                                src={prod.imageUrl}
                                alt={prod.name}
                                className="h-full w-full object-cover transition-opacity duration-300 group-hover:opacity-85"
                              />
                            ) : (
                              <Coffee className="h-9 w-9 text-darkBrown/30" />
                            )}
                            {soldOut && (
                              <span className="absolute left-2 top-2 rounded-pill bg-deepBrown px-2.5 py-0.5 font-label text-xs uppercase text-textOnDark">
                                Sold Out
                              </span>
                            )}
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-4 min-w-0">
                            <div className="space-y-1">
                              <h3 className="font-label text-lg tablet:text-xl uppercase text-darkBrown leading-tight line-clamp-2">
                                {prod.name}
                              </h3>
                              {prod.description && (
                                <p className="font-body text-sm text-darkBrown/75 line-clamp-2">
                                  {prod.description}
                                </p>
                              )}
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <span className="font-heading text-base tablet:text-lg text-darkBrown">
                                {prod.variants.length > 1 ? 'From ' : ''}
                                {formatPrice(minPrice)}
                              </span>
                              <span className="inline-flex min-h-[34px] items-center rounded-pill bg-primary px-3.5 font-label text-xs uppercase tracking-wider text-darkBrown">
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
