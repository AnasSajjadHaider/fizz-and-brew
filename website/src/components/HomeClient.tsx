'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Coffee, Sparkles, Star, Timer } from 'lucide-react';
import type { WebsiteProductDTO } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import {
  BlockReveal,
  CupFrame,
  CupHover,
  HeroTitleReveal,
  PhotoReveal,
  PhotoSettle,
  PillReveal,
  SectionHeadingReveal,
  heroCups,
  textScrub,
} from '@/components/motion/CoffeeMotion';
import { HeroRibbonTicker } from '@/components/motion/HeroRibbonTicker';
import { FaqAccordion } from '@/components/FaqAccordion';
import { ProductModal } from '@/components/ProductModal';
import { StickyMobileCartBar } from '@/components/StickyMobileCartBar';
import { useCartUI } from '@/context/CartUIContext';

const FALLBACK_SIGNATURES = [
  {
    id: 'sig-1',
    name: 'Iced Spanish Latte',
    description: 'Double ristretto pulled over sweetened condensed milk and ice.',
    price: 680,
    image: '/images/hero-cup-1.png',
  },
  {
    id: 'sig-2',
    name: 'Espresso Citrus Tonic',
    description: 'Bright single-origin espresso layered over chilled botanical tonic.',
    price: 620,
    image: '/images/hero-cup-2.png',
  },
  {
    id: 'sig-3',
    name: 'Caramel Cold Brew',
    description: '18-hour slow-steeped cold brew finished with house salted caramel.',
    price: 650,
    image: '/images/hero-cup-3.png',
  },
];

const CHOOSE_CARDS = [
  {
    title: 'Small-Batch Roasts',
    description:
      'Every espresso shot is dialed in daily from freshly roasted specialty beans for a balanced, syrupy crema.',
    image: '/images/choose-card-1.png',
    icon: Coffee,
  },
  {
    title: 'Craft Fizz & Botanicals',
    description:
      'House-infused syrups, cold-pressed citrus, and crisp sparkling infusions crafted to refresh on the warmest days.',
    image: '/images/choose-card-2.png',
    icon: Sparkles,
  },
  {
    title: 'Live Barista Queue',
    description:
      'No guesswork. Your order punches straight into our POS kitchen display with real-time prep tracking.',
    image: '/images/choose-card-3.png',
    icon: Timer,
  },
];

const TESTIMONIALS = [
  {
    quote:
      'The Espresso Tonic and Iced Spanish Latte are unmatched. Ordering online on my way to the cafe saves me 10 minutes every morning.',
    author: 'Ayesha K.',
    tag: 'Daily Pickup Regular',
  },
  {
    quote:
      'Super clean mobile ordering—no app download, no password, and I can watch my order go from preparing to ready in real time.',
    author: 'Zain M.',
    tag: 'Delivery Customer',
  },
  {
    quote:
      'Rich espresso that actually cuts through milk, plus their sparkling drinks are the best afternoon pick-me-up in town.',
    author: 'Sana R.',
    tag: 'Weekend Brunch Fan',
  },
];

export function HomeClient({
  featuredProducts,
}: {
  featuredProducts: WebsiteProductDTO[];
}) {
  const { openCart } = useCartUI();
  const [selectedProduct, setSelectedProduct] = useState<WebsiteProductDTO | null>(null);

  const cup1Ref = useRef<HTMLDivElement | null>(null);
  const cup2Ref = useRef<HTMLDivElement | null>(null);
  const cup3Ref = useRef<HTMLDivElement | null>(null);
  const scrubRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const cleanupCups = heroCups([cup1Ref.current, cup2Ref.current, cup3Ref.current], {
      stagger: 120,
      delay: 250,
    });
    const cleanupScrub = textScrub(scrubRef.current, { maxShift: 20 });
    return () => {
      cleanupCups();
      cleanupScrub();
    };
  }, []);

  const hasLiveFeatured = featuredProducts.length > 0;

  return (
    <div className="w-full overflow-x-hidden">
      {/* 1. HERO SECTION */}
      <section className="relative bg-darkBrown text-textOnDark overflow-hidden">
        {/* Decorative background splashes */}
        <img
          src="/images/hero-splash-left.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-0 h-[420px] w-auto opacity-20 object-contain select-none"
        />
        <img
          src="/images/hero-splash-right.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-8 h-[420px] w-auto opacity-20 object-contain select-none"
        />

        <div className="relative z-10 mx-auto max-w-content px-5 tablet:px-[30px] pt-14 tablet:pt-20 desktop:pt-24 pb-8">
          <div className="grid grid-cols-1 tablet:grid-cols-12 gap-10 items-center">
            <div className="tablet:col-span-7 space-y-6">
              <span className="inline-flex items-center gap-2 rounded-pill border border-textOnDark/25 bg-deepBrown/80 px-4 py-1.5 font-label text-sm uppercase tracking-widest text-primary">
                Freshly Roasted · Made to Order
              </span>

              <HeroTitleReveal
                text="CRAFT COFFEE & SIGNATURE FIZZ"
                className="font-heading text-4xl tablet:text-6xl desktop:text-7xl uppercase leading-[1.06] text-textOnDark"
              />

              <p className="max-w-headingBlock font-body text-lg tablet:text-xl text-textOnDark/85 leading-relaxed">
                Velvety espresso, 18-hour cold brew, and sparkling craft sodas—order
                online in seconds for express counter pickup or doorstep delivery.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/menu"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark"
                >
                  <span>Order Now</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  href="/track"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-pill border border-textOnDark/35 px-7 font-label text-lg uppercase tracking-wider text-textOnDark transition-colors hover:border-primary hover:text-primary"
                >
                  Track Order
                </Link>
              </div>
            </div>

            {/* 3 Floating Hero Cups */}
            <div className="tablet:col-span-5 relative flex items-center justify-center min-h-[300px] tablet:min-h-[380px]">
              <div
                ref={cup1Ref}
                className="relative z-10 -mr-6 translate-y-4 w-[110px] tablet:w-[140px]"
              >
                <CupFrame amplitude={6}>
                  <img
                    src="/images/hero-cup-1.png"
                    alt="Iced Latte Cup"
                    className="w-full h-auto object-contain"
                  />
                </CupFrame>
              </div>
              <div ref={cup2Ref} className="relative z-20 w-[145px] tablet:w-[190px]">
                <CupFrame amplitude={8}>
                  <img
                    src="/images/hero-cup-2.png"
                    alt="Signature Fizz & Brew Cup"
                    className="w-full h-auto object-contain"
                  />
                </CupFrame>
              </div>
              <div
                ref={cup3Ref}
                className="relative z-10 -ml-6 translate-y-6 w-[110px] tablet:w-[140px]"
              >
                <CupFrame amplitude={5}>
                  <img
                    src="/images/hero-cup-3.png"
                    alt="Cold Brew Cup"
                    className="w-full h-auto object-contain"
                  />
                </CupFrame>
              </div>
            </div>
          </div>
        </div>

        {/* Live Curved Drink Ticker */}
        <div className="w-full pt-2 pb-4">
          <HeroRibbonTicker />
        </div>
      </section>

      {/* 2. BRAND STATEMENT SECTION */}
      <section className="bg-white py-[60px] tablet:py-[80px] desktop:py-[100px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-12">
          <div className="mx-auto max-w-block text-center space-y-6">
            <div ref={scrubRef} className="overflow-hidden">
              <SectionHeadingReveal
                text="BOLD ESPRESSO MEETS SPARKLING CRAFT"
                as="h2"
                className="font-heading text-3xl tablet:text-5xl uppercase text-darkBrown leading-tight"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <PillReveal delay={0}>
                <div className="inline-flex items-center gap-3 rounded-pill border border-hairline bg-warmWhite px-4 py-2">
                  <img
                    src="/images/statement-pill-1.png"
                    alt="Specialty Beans"
                    className="h-8 w-auto object-contain"
                  />
                  <span className="font-label text-base uppercase tracking-wider text-darkBrown">
                    100% Arabica Roast
                  </span>
                </div>
              </PillReveal>
              <PillReveal delay={120}>
                <div className="inline-flex items-center gap-3 rounded-pill border border-hairline bg-warmWhite px-4 py-2">
                  <img
                    src="/images/statement-pill-2.png"
                    alt="House Craft Fizz"
                    className="h-8 w-auto object-contain"
                  />
                  <span className="font-label text-base uppercase tracking-wider text-darkBrown">
                    House-Infused Fizz
                  </span>
                </div>
              </PillReveal>
            </div>

            <BlockReveal rise={24}>
              <p className="font-body text-lg tablet:text-xl text-darkBrown/80 leading-relaxed">
                At Fizz &amp; Brew, every cup is pulled, steeped, or carbonated to order.
                Whether you crave a classic velvety flat white or a bright citrus espresso
                tonic, we craft each drink for maximum flavor and zero wait.
              </p>
            </BlockReveal>
          </div>

          <PhotoReveal className="mx-auto max-w-block overflow-hidden rounded-card border border-hairline bg-warmWhite">
            <img
              src="/images/about-cafe.png"
              alt="Inside Fizz & Brew Cafe"
              className="w-full h-[260px] tablet:h-[420px] object-cover"
            />
          </PhotoReveal>
        </div>
      </section>

      {/* 3. FEATURED LIVE MENU PREVIEW */}
      <section className="bg-warmWhite border-y border-hairline py-[60px] tablet:py-[80px] desktop:py-[100px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-10">
          <div className="flex flex-col tablet:flex-row tablet:items-end justify-between gap-4">
            <div className="max-w-headingBlock space-y-2">
              <p className="font-label text-base uppercase tracking-widest text-darkBrown/70">
                Fresh From The Bar
              </p>
              <SectionHeadingReveal
                text="SIGNATURE BREWS & FIZZ"
                as="h2"
                className="font-heading text-3xl tablet:text-4xl uppercase text-darkBrown"
              />
            </div>
            <Link
              href="/menu"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-pill bg-primary px-6 font-label text-base uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 self-start tablet:self-auto"
            >
              <span>View Full Menu</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {hasLiveFeatured ? (
            <div className="grid grid-cols-1 tablet:grid-cols-3 gap-6">
              {featuredProducts.slice(0, 6).map((prod) => {
                const defaultVar =
                  prod.variants.find((v) => v.isDefault) ?? prod.variants[0];
                const minPrice = prod.variants.reduce(
                  (min, v) => (v.price < min ? v.price : min),
                  defaultVar?.price ?? 0
                );
                const soldOut =
                  !prod.isAvailable || prod.variants.every((v) => !v.isAvailable);

                return (
                  <CupHover key={prod.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(prod)}
                      className="group flex h-full w-full flex-col overflow-hidden rounded-card border border-hairline bg-white text-left transition-colors hover:border-darkBrown/35"
                    >
                      <div className="relative h-52 w-full bg-warmWhite border-b border-hairline overflow-hidden flex items-center justify-center">
                        {prod.imageUrl ? (
                          <img
                            src={prod.imageUrl}
                            alt={prod.name}
                            className="h-full w-full object-cover transition-opacity duration-300 group-hover:opacity-85"
                          />
                        ) : (
                          <Coffee className="h-12 w-12 text-darkBrown/30" />
                        )}
                        {soldOut && (
                          <span className="absolute right-3 top-3 rounded-pill bg-deepBrown px-3 py-1 font-label text-xs uppercase text-textOnDark">
                            Sold Out
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                        <div className="space-y-1.5">
                          <h3 className="font-label text-xl uppercase text-darkBrown">
                            {prod.name}
                          </h3>
                          {prod.description && (
                            <p className="font-body text-sm text-darkBrown/75 line-clamp-2">
                              {prod.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-hairline">
                          <span className="font-heading text-lg text-darkBrown">
                            {formatPrice(minPrice)}
                          </span>
                          <span className="inline-flex min-h-[36px] items-center rounded-pill bg-primary px-4 font-label text-sm uppercase text-darkBrown">
                            {soldOut ? 'View' : 'Customize'}
                          </span>
                        </div>
                      </div>
                    </button>
                  </CupHover>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 tablet:grid-cols-3 gap-6">
              {FALLBACK_SIGNATURES.map((item) => (
                <CupHover key={item.id}>
                  <Link
                    href="/menu"
                    className="group flex h-full flex-col overflow-hidden rounded-card border border-hairline bg-white"
                  >
                    <div className="h-52 w-full bg-warmWhite border-b border-hairline flex items-center justify-center p-4">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-full w-auto object-contain transition-opacity duration-300 group-hover:opacity-80"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                      <div className="space-y-1.5">
                        <h3 className="font-label text-xl uppercase text-darkBrown">
                          {item.name}
                        </h3>
                        <p className="font-body text-sm text-darkBrown/75">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-hairline">
                        <span className="font-heading text-lg text-darkBrown">
                          {formatPrice(item.price)}
                        </span>
                        <span className="inline-flex min-h-[36px] items-center rounded-pill bg-primary px-4 font-label text-sm uppercase text-darkBrown">
                          Order Now
                        </span>
                      </div>
                    </div>
                  </Link>
                </CupHover>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. WHY CHOOSE FIZZ & BREW */}
      <section className="bg-darkBrown text-textOnDark py-[60px] tablet:py-[80px] desktop:py-[100px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-12">
          <div className="max-w-headingBlock space-y-3">
            <p className="font-label text-base uppercase tracking-widest text-primary">
              The Fizz &amp; Brew Standard
            </p>
            <SectionHeadingReveal
              text="WHY CHOOSE FIZZ & BREW"
              as="h2"
              className="font-heading text-3xl tablet:text-4xl uppercase text-textOnDark"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-3 gap-6">
            {CHOOSE_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <BlockReveal key={card.title} rise={32} delay={idx * 0.1}>
                  <div className="flex h-full flex-col justify-between rounded-card bg-deepBrown border border-textOnDark/10 p-6 space-y-6">
                    <div className="space-y-3">
                      <div className="inline-flex h-11 w-11 items-center justify-center rounded-pill bg-darkBrown text-primary border border-textOnDark/15">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="font-label text-2xl uppercase text-textOnDark">
                        {card.title}
                      </h3>
                      <p className="font-body text-base text-textOnDark/80 leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                    <CupFrame amplitude={4} className="pt-2 flex justify-center">
                      <img
                        src={card.image}
                        alt={card.title}
                        className="h-44 w-auto object-contain"
                      />
                    </CupFrame>
                  </div>
                </BlockReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. TESTIMONIALS */}
      <section className="bg-white py-[60px] tablet:py-[80px] desktop:py-[100px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-10">
          <div className="text-center max-w-headingBlock mx-auto space-y-2">
            <p className="font-label text-base uppercase tracking-widest text-darkBrown/70">
              Community Favorites
            </p>
            <SectionHeadingReveal
              text="LOVED BY REGULARS"
              as="h2"
              className="font-heading text-3xl tablet:text-4xl uppercase text-darkBrown"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, idx) => (
              <BlockReveal key={t.author} rise={24} delay={idx * 0.1}>
                <div className="flex h-full flex-col justify-between rounded-card border border-hairline bg-warmWhite p-6 space-y-5">
                  <div className="flex items-center gap-1 text-primary">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-primary text-primary" />
                    ))}
                  </div>
                  <p className="font-body text-base tablet:text-lg text-darkBrown leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="pt-3 border-t border-hairline">
                    <p className="font-label text-base uppercase text-darkBrown">
                      {t.author}
                    </p>
                    <p className="font-body text-sm text-darkBrown/65">{t.tag}</p>
                  </div>
                </div>
              </BlockReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 6. FAQ ACCORDION */}
      <section className="bg-white pb-[60px] tablet:pb-[80px] desktop:pb-[100px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-10">
          <div className="text-center max-w-headingBlock mx-auto space-y-2">
            <p className="font-label text-base uppercase tracking-widest text-darkBrown/70">
              Got Questions?
            </p>
            <SectionHeadingReveal
              text="FREQUENTLY ASKED"
              as="h2"
              className="font-heading text-3xl tablet:text-4xl uppercase text-darkBrown"
            />
          </div>
          <FaqAccordion />
        </div>
      </section>

      {/* 7. BOTTOM CTA BANNER */}
      <section className="bg-darkBrown text-textOnDark py-[60px] tablet:py-[80px] border-t border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px]">
          <div className="grid grid-cols-1 tablet:grid-cols-12 gap-8 items-center rounded-card bg-deepBrown border border-textOnDark/15 p-6 tablet:p-12">
            <div className="tablet:col-span-7 space-y-5">
              <SectionHeadingReveal
                text="READY FOR YOUR NEXT CUP?"
                as="h2"
                className="font-heading text-3xl tablet:text-5xl uppercase text-textOnDark leading-tight"
              />
              <p className="font-body text-lg text-textOnDark/85 max-w-lg">
                Skip the queue and order directly from our live cafe menu. Ready for
                pickup or delivered straight to your door.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/menu"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark"
                >
                  <span>Order Now</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-pill border border-textOnDark/30 px-7 font-label text-lg uppercase tracking-wider text-textOnDark hover:border-primary hover:text-primary transition-colors"
                >
                  Visit &amp; Contact
                </Link>
              </div>
            </div>
            <div className="tablet:col-span-5 flex justify-center">
              <PhotoSettle range={12}>
                <img
                  src="/images/cta-coffee.png"
                  alt="Fizz & Brew Coffee"
                  className="w-full max-w-[340px] h-auto object-contain"
                />
              </PhotoSettle>
            </div>
          </div>
        </div>
      </section>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAdded={openCart}
      />
      <StickyMobileCartBar />
    </div>
  );
}
