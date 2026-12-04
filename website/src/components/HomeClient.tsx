'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Coffee } from 'lucide-react';
import type { WebsiteProductDTO } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import {
  BlockReveal,
  CoffeeBeanIntro,
  CupFrame,
  CupHover,
  HeroTitleReveal,
  PhotoReveal,
  ScrollParallaxCup,
  ScrollSpreadGallery,
  ScrollWordReveal,
  SectionHeadingReveal,
  heroCups,
  type StatementToken,
} from '@/components/motion/CoffeeMotion';
import { HeroRibbonTicker } from '@/components/motion/HeroRibbonTicker';
import { FaqAccordion } from '@/components/FaqAccordion';
import { ProductModal } from '@/components/ProductModal';
import { StickyMobileCartBar } from '@/components/StickyMobileCartBar';
import { useCartUI } from '@/context/CartUIContext';

const FALLBACK_SIGNATURES = [
  {
    id: 'sig-1',
    name: 'Classic Latte',
    price: 580,
    image: '/images/hero-cup-1.png',
  },
  {
    id: 'sig-2',
    name: 'Signature Espresso',
    price: 390,
    image: '/images/hero-cup-2.png',
  },
  {
    id: 'sig-3',
    name: 'Caramel Macchiato',
    price: 670,
    image: '/images/hero-cup-3.png',
  },
  {
    id: 'sig-4',
    name: 'Vanilla Cold Brew',
    price: 650,
    image: '/images/choose-card-1.png',
  },
  {
    id: 'sig-5',
    name: 'Velvet Mocha',
    price: 720,
    image: '/images/choose-card-2.png',
  },
  {
    id: 'sig-6',
    name: 'Hazelnut Cappuccino',
    price: 630,
    image: '/images/choose-card-3.png',
  },
];

const STATEMENT_TOKENS: StatementToken[] = [
  { type: 'word', text: 'AT' },
  { type: 'word', text: 'FIZZ' },
  { type: 'word', text: '&' },
  { type: 'word', text: 'BREW,' },
  { type: 'word', text: 'EVERY' },
  { type: 'pill', image: '/images/statement-pill-1.png', alt: 'Roasted Coffee Beans' },
  { type: 'word', text: 'CUP' },
  { type: 'word', text: 'IS' },
  { type: 'word', text: 'CRAFTED' },
  { type: 'word', text: 'FROM' },
  { type: 'word', text: 'SELECTED' },
  { type: 'word', text: 'BEANS.' },
  { type: 'word', text: 'GREAT' },
  { type: 'word', text: 'COFFEE' },
  { type: 'word', text: 'IS' },
  { type: 'word', text: 'MORE' },
  { type: 'word', text: 'THAN' },
  { type: 'word', text: 'A' },
  { type: 'pill', image: '/images/statement-pill-2.png', alt: 'Craft Fizz & Brew' },
  { type: 'word', text: 'MOMENT' },
  { type: 'word', text: 'TO' },
  { type: 'word', text: 'PAUSE,' },
  { type: 'word', text: 'CONNECT,' },
  { type: 'word', text: 'AND' },
  { type: 'word', text: 'ENJOY' },
  { type: 'word', text: 'LIFE.' },
];

const BREW_PILLARS_LEFT = [
  {
    title: 'PREMIUM COFFEE BEANS',
    description:
      'Carefully selected small-batch beans for exceptional aroma and rich crema in every cup.',
  },
  {
    title: 'FRESH EVERY DAY',
    description:
      'Handcrafted with precision, delivering bright espresso and sparkling fizz flavor every sip.',
  },
];

const BREW_PILLARS_RIGHT = [
  {
    title: 'EXPERT BARISTAS',
    description:
      'Freshly brewed and carbonated to order for the perfect balance of boldness and clarity.',
  },
  {
    title: 'LIVE BARISTA QUEUE',
    description:
      'Order online in seconds and watch your cup move from brew bar to pickup counter live.',
  },
];

const SPREAD_CARDS = [
  { image: '/images/ambiance-1.png', alt: 'Fizz & Brew Lounge Seating' },
  { image: '/images/about-cafe.png', alt: 'Inside Fizz & Brew Roastery' },
  { image: '/images/ambiance-2.png', alt: 'Evening Espresso & Fizz Bar' },
];

const BRANCHES = [
  {
    name: 'THE RESERVE ROASTERY',
    address: 'Flagship Espresso & Craft Fizz Bar',
    hours: 'MONDAY – SUNDAY · 8:00 AM – 11:30 PM',
    image: '/images/ambiance-1.png',
    cta: 'ORDER PICKUP',
    href: '/menu',
  },
  {
    name: 'THE BREW STUDIO',
    address: 'Express Counter & Local Delivery Hub',
    hours: 'MONDAY – SUNDAY · 8:00 AM – 11:30 PM',
    image: '/images/ambiance-2.png',
    cta: 'GET DIRECTIONS',
    href: '/contact',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'A TRULY POLISHED EXPERIENCE. THE SERVICE FEELS EFFORTLESS, RELIABLE, AND CAREFULLY DESIGNED. EVERYTHING WORKS TOGETHER PERFECTLY. I WOULD HIGHLY RECOMMEND IT.',
    author: 'DANIEL BROOKS',
    tag: 'PRODUCT DESIGNER',
  },
  {
    quote:
      'THE ESPRESSO TONIC AND ICED SPANISH LATTE ARE UNMATCHED. ORDERING ONLINE ON MY WAY TO THE CAFE SAVES ME TEN MINUTES EVERY SINGLE MORNING.',
    author: 'AYESHA KHAN',
    tag: 'DAILY PICKUP REGULAR',
  },
  {
    quote:
      'FROM THE FIRST SIP TO LIVE ORDER TRACKING, EVERYTHING FEELS THOUGHTFUL AND FAST. RICH ESPRESSO THAT ACTUALLY CUTS THROUGH MILK.',
    author: 'MAYA THORPE',
    tag: 'CREATIVE DIRECTOR',
  },
];

const STORIES = [
  {
    tag: 'BREWING GUIDE',
    date: 'SIGNATURE ROAST',
    title: 'MASTER THE PERFECT POUR-OVER & COLD BREW AT HOME',
    image: '/images/choose-card-1.png',
    href: '/about',
  },
  {
    tag: 'CRAFT FIZZ',
    date: 'BOTANICALS',
    title: 'CHOOSING THE RIGHT CITRUS & ESPRESSO PAIRING FOR YOUR TASTE',
    image: '/images/choose-card-2.png',
    href: '/menu',
  },
  {
    tag: 'COFFEE GUIDE',
    date: 'BARISTA NOTES',
    title: 'ESPRESSO VS LATTE: WHICH ONE IS RIGHT FOR YOUR RITUAL TODAY?',
    image: '/images/choose-card-3.png',
    href: '/menu',
  },
];

export function HomeClient({
  featuredProducts,
}: {
  featuredProducts: WebsiteProductDTO[];
}) {
  const { openCart } = useCartUI();
  const [selectedProduct, setSelectedProduct] = useState<WebsiteProductDTO | null>(null);
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  const cup1Ref = useRef<HTMLDivElement | null>(null);
  const cup2Ref = useRef<HTMLDivElement | null>(null);
  const cup3Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const cleanupCups = heroCups([cup1Ref.current, cup2Ref.current, cup3Ref.current], {
      stagger: 120,
      delay: 550,
    });
    return () => {
      cleanupCups();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveTestimonial((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  const hasLiveFeatured = featuredProducts.length > 0;

  return (
    <div className="w-full overflow-x-hidden">
      <CoffeeBeanIntro />

      {/* 1. HERO SECTION — Centered Display Title + Curved Ticker Behind 3 Cups */}
      <section className="relative bg-darkBrown text-textOnDark overflow-hidden pt-12 tablet:pt-16 desktop:pt-20">
        <div className="relative z-10 mx-auto max-w-content px-5 tablet:px-[30px] text-center">
          <HeroTitleReveal
            text="YOUR DAILY COFFEE RITUAL"
            className="mx-auto max-w-[720px] font-heading text-4xl tablet:text-6xl desktop:text-[72px] uppercase leading-[1.03] tracking-tight text-textOnDark"
          />
        </div>

        {/* Curved Ticker + Overlapping 3 Cups */}
        <div className="relative mt-6 tablet:mt-8 min-h-[280px] tablet:min-h-[380px] flex items-end justify-center">
          {/* Curved Drink Ticker behind cups */}
          <div className="pointer-events-none absolute inset-x-0 bottom-8 tablet:bottom-12 z-10">
            <HeroRibbonTicker separator="  -  " speed={75} />
          </div>

          {/* 3 Hero Cups fanned at bottom center */}
          <div className="relative z-20 flex items-end justify-center -mb-6 tablet:-mb-10 px-4">
            <div
              ref={cup1Ref}
              className="relative z-10 -mr-5 tablet:-mr-8 translate-y-3 -rotate-6 w-[118px] tablet:w-[175px] desktop:w-[205px]"
            >
              <CupFrame amplitude={6}>
                <img
                  src="/images/hero-cup-1.png"
                  alt="Iced Latte Cup"
                  className="w-full h-auto object-contain select-none"
                />
              </CupFrame>
            </div>

            <div
              ref={cup2Ref}
              className="relative z-30 -translate-y-4 w-[150px] tablet:w-[225px] desktop:w-[265px]"
            >
              <CupFrame amplitude={8}>
                <img
                  src="/images/hero-cup-2.png"
                  alt="Signature Fizz & Brew Cup"
                  className="w-full h-auto object-contain select-none"
                />
              </CupFrame>
            </div>

            <div
              ref={cup3Ref}
              className="relative z-10 -ml-5 tablet:-ml-8 translate-y-3 rotate-6 w-[118px] tablet:w-[175px] desktop:w-[205px]"
            >
              <CupFrame amplitude={5}>
                <img
                  src="/images/hero-cup-3.png"
                  alt="Cold Brew Cup"
                  className="w-full h-auto object-contain select-none"
                />
              </CupFrame>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BRAND STATEMENT (Scroll Word Scrub + Inline Pills + 3D Cup on BREW) */}
      <section className="bg-white py-[70px] tablet:py-[100px] desktop:py-[120px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-16 tablet:space-y-20">
          <div className="mx-auto max-w-[820px] text-center">
            <ScrollWordReveal
              tokens={STATEMENT_TOKENS}
              className="font-heading text-2xl tablet:text-4xl desktop:text-[42px] uppercase leading-[1.35] text-darkBrown"
            />
          </div>

          {/* Centered Cup sitting on giant BREW wordmark */}
          <div className="relative mx-auto flex max-w-[520px] flex-col items-center justify-center pt-6">
            <ScrollParallaxCup className="relative z-20 -mb-12 tablet:-mb-16">
              <CupFrame amplitude={6}>
                <img
                  src="/images/hero-cup-2.png"
                  alt="Fizz & Brew Signature Cup"
                  className="h-[190px] tablet:h-[240px] w-auto object-contain drop-shadow-xl select-none"
                />
              </CupFrame>
            </ScrollParallaxCup>
            <p
              aria-hidden="true"
              className="relative z-10 font-heading text-[78px] tablet:text-[128px] leading-[0.85] uppercase tracking-tight text-[#6A3317] select-none"
            >
              BREW
            </p>
          </div>
        </div>
      </section>

      {/* 3. FIND YOUR PERFECT BREW — Clean 3x2 Menu Grid + Centered Yellow Pill */}
      <section className="bg-white py-[60px] tablet:py-[90px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-12">
          <div className="text-center">
            <SectionHeadingReveal
              text="FIND YOUR PERFECT BREW"
              as="h2"
              className="font-heading text-3xl tablet:text-5xl uppercase text-darkBrown leading-tight"
            />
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
                      className="group flex h-full w-full flex-col overflow-hidden rounded-card bg-warmWhite p-5 text-left transition-colors hover:bg-[#F2ECE4]"
                    >
                      <div className="relative flex h-56 w-full items-center justify-center overflow-hidden">
                        {prod.imageUrl ? (
                          <img
                            src={prod.imageUrl}
                            alt={prod.name}
                            className="h-48 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <Coffee className="h-14 w-14 text-darkBrown/30" />
                        )}
                        {soldOut && (
                          <span className="absolute right-0 top-0 rounded-pill bg-deepBrown px-3 py-1 font-label text-xs uppercase text-textOnDark">
                            Sold Out
                          </span>
                        )}
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-3 pt-2">
                        <h3 className="font-label text-base tablet:text-lg uppercase tracking-wide text-darkBrown">
                          {prod.name}
                        </h3>
                        <span className="font-label text-base tablet:text-lg text-darkBrown shrink-0">
                          {formatPrice(minPrice)}
                        </span>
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
                    className="group flex h-full flex-col overflow-hidden rounded-card bg-warmWhite p-5 transition-colors hover:bg-[#F2ECE4]"
                  >
                    <div className="flex h-56 w-full items-center justify-center overflow-hidden">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-48 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3 pt-2">
                      <h3 className="font-label text-base tablet:text-lg uppercase tracking-wide text-darkBrown">
                        {item.name}
                      </h3>
                      <span className="font-label text-base tablet:text-lg text-darkBrown shrink-0">
                        {formatPrice(item.price)}
                      </span>
                    </div>
                  </Link>
                </CupHover>
              ))}
            </div>
          )}

          <div className="flex justify-center pt-2">
            <Link
              href="/menu"
              className="inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-8 font-label text-sm uppercase tracking-widest text-darkBrown transition-colors duration-300 hover:bg-darkBrown hover:text-textOnDark"
            >
              EXPLORE MENU
            </Link>
          </div>
        </div>
      </section>

      {/* 4. EVERY CUP, PERFECTLY BREWED — 4 Dark Feature Cards Around Centered Floating Cup */}
      <section className="bg-darkBrown text-textOnDark py-[70px] tablet:py-[100px] overflow-hidden">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-14">
          <div className="text-center">
            <SectionHeadingReveal
              text="EVERY CUP, PERFECTLY BREWED"
              as="h2"
              className="mx-auto max-w-[520px] font-heading text-3xl tablet:text-5xl uppercase text-textOnDark leading-tight"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-12 items-center gap-8">
            {/* Left 2 Cards */}
            <div className="tablet:col-span-4 space-y-6">
              {BREW_PILLARS_LEFT.map((pillar, idx) => (
                <BlockReveal key={pillar.title} rise={24} delay={idx * 0.1}>
                  <div className="rounded-card bg-deepBrown border border-textOnDark/10 p-6 space-y-2.5">
                    <h3 className="font-label text-lg uppercase tracking-wider text-textOnDark">
                      {pillar.title}
                    </h3>
                    <p className="font-body text-sm tablet:text-base text-textOnDark/75 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </BlockReveal>
              ))}
            </div>

            {/* Center Floating / Tilting Cup */}
            <div className="tablet:col-span-4 flex justify-center py-4">
              <ScrollParallaxCup>
                <CupFrame amplitude={7}>
                  <img
                    src="/images/hero-cup-2.png"
                    alt="Perfectly Brewed Cup"
                    className="h-[260px] tablet:h-[320px] w-auto object-contain rotate-6 drop-shadow-2xl select-none"
                  />
                </CupFrame>
              </ScrollParallaxCup>
            </div>

            {/* Right 2 Cards */}
            <div className="tablet:col-span-4 space-y-6">
              {BREW_PILLARS_RIGHT.map((pillar, idx) => (
                <BlockReveal key={pillar.title} rise={24} delay={idx * 0.1}>
                  <div className="rounded-card bg-deepBrown border border-textOnDark/10 p-6 space-y-2.5">
                    <h3 className="font-label text-lg uppercase tracking-wider text-textOnDark">
                      {pillar.title}
                    </h3>
                    <p className="font-body text-sm tablet:text-base text-textOnDark/75 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </BlockReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. CRAFTED FOR EVERY MOMENT — Scroll-Spreading Photo Gallery */}
      <section className="bg-white py-[70px] tablet:py-[100px] overflow-hidden">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-10">
          <div className="text-center">
            <SectionHeadingReveal
              text="CRAFTED FOR EVERY MOMENT"
              as="h2"
              className="mx-auto max-w-[520px] font-heading text-3xl tablet:text-5xl uppercase text-darkBrown leading-tight"
            />
          </div>

          <ScrollSpreadGallery cards={SPREAD_CARDS} />
        </div>
      </section>

      {/* 6. BRANCHES / LOCATIONS — 2 Side-by-Side Ambiance Cards */}
      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-12">
          <div className="text-center">
            <SectionHeadingReveal
              text="VISIT OUR ROASTERY"
              as="h2"
              className="font-heading text-3xl tablet:text-5xl uppercase text-darkBrown leading-tight"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-2 gap-8">
            {BRANCHES.map((branch, idx) => (
              <PhotoReveal key={branch.name} delay={idx * 120}>
                <div className="overflow-hidden rounded-card bg-warmWhite border border-hairline">
                  <div className="h-[240px] tablet:h-[300px] w-full overflow-hidden">
                    <img
                      src={branch.image}
                      alt={branch.name}
                      className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-label text-xl uppercase tracking-wide text-darkBrown">
                        {branch.name}
                      </h3>
                      <Link
                        href={branch.href}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-pill bg-primary px-5 font-label text-xs uppercase tracking-widest text-darkBrown transition-colors hover:bg-darkBrown hover:text-textOnDark"
                      >
                        {branch.cta}
                      </Link>
                    </div>
                    <div className="flex flex-col tablet:flex-row tablet:items-center justify-between gap-2 pt-2 border-t border-hairline font-label text-xs uppercase tracking-wider text-darkBrown/70">
                      <span>{branch.address}</span>
                      <span>{branch.hours}</span>
                    </div>
                  </div>
                </div>
              </PhotoReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 7. LOVED BY COFFEE LOVERS — Dark Wood Tray + Side Splashes + Sliding Quotes */}
      <section className="bg-white py-[70px] tablet:py-[100px] overflow-hidden">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-12">
          <div className="text-center">
            <SectionHeadingReveal
              text="LOVED BY COFFEE LOVERS"
              as="h2"
              className="mx-auto max-w-[460px] font-heading text-3xl tablet:text-5xl uppercase text-darkBrown leading-tight"
            />
          </div>

          <div className="relative mx-auto max-w-[660px] py-6">
            {/* Decorative Coffee Splashes bursting on both sides */}
            <img
              src="/images/hero-splash-left.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none hidden tablet:block absolute -left-32 top-1/2 -translate-y-1/2 h-[220px] w-auto object-contain select-none"
            />
            <img
              src="/images/hero-splash-right.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none hidden tablet:block absolute -right-32 top-1/2 -translate-y-1/2 h-[220px] w-auto object-contain select-none"
            />

            {/* Dark Wood / Espresso Tray */}
            <div className="relative z-10 overflow-hidden rounded-card bg-deepBrown border-4 border-[#6A3317]/60 p-8 tablet:p-12 text-textOnDark">
              <span className="font-heading text-5xl leading-none text-primary select-none">
                &ldquo;
              </span>

              <div className="mt-2 min-h-[150px] flex flex-col justify-between">
                <p className="font-label text-lg tablet:text-xl uppercase leading-relaxed tracking-wide text-textOnDark">
                  {TESTIMONIALS[activeTestimonial].quote}
                </p>

                <div className="mt-8 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-label text-sm uppercase tracking-widest text-primary">
                      {TESTIMONIALS[activeTestimonial].author}
                    </p>
                    <p className="font-body text-xs uppercase tracking-wider text-textOnDark/65">
                      {TESTIMONIALS[activeTestimonial].tag}
                    </p>
                  </div>

                  {/* Interactive Slider Dots */}
                  <div className="flex items-center gap-2">
                    {TESTIMONIALS.map((t, idx) => (
                      <button
                        key={t.author}
                        type="button"
                        aria-label={`Show testimonial from ${t.author}`}
                        onClick={() => setActiveTestimonial(idx)}
                        className={`h-2.5 rounded-pill transition-all duration-300 ${idx === activeTestimonial
                            ? 'w-7 bg-primary'
                            : 'w-2.5 bg-textOnDark/30 hover:bg-textOnDark/60'
                          }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. EVERYTHING YOU NEED TO KNOW — Centered Narrow FAQ */}
      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-10">
          <div className="text-center">
            <SectionHeadingReveal
              text="EVERYTHING YOU NEED TO KNOW"
              as="h2"
              className="mx-auto max-w-[480px] font-heading text-3xl tablet:text-5xl uppercase text-darkBrown leading-tight"
            />
          </div>
          <div className="mx-auto max-w-[680px]">
            <FaqAccordion />
          </div>
        </div>
      </section>

      {/* 9. DISCOVER THE COFFEE WORLD — 3-Column Editorial Cards */}
      <section className="bg-white pt-[60px] pb-[90px] tablet:pt-[80px] tablet:pb-[120px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-12">
          <div className="text-center">
            <SectionHeadingReveal
              text="DISCOVER THE COFFEE WORLD"
              as="h2"
              className="mx-auto max-w-[480px] font-heading text-3xl tablet:text-5xl uppercase text-darkBrown leading-tight"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-3 gap-6">
            {STORIES.map((story, idx) => (
              <BlockReveal key={story.title} rise={24} delay={idx * 0.1}>
                <Link
                  href={story.href}
                  className="group block overflow-hidden rounded-card bg-warmWhite border border-hairline transition-colors hover:border-darkBrown/35"
                >
                  <div className="h-56 w-full overflow-hidden bg-deepBrown/10">
                    <img
                      src={story.image}
                      alt={story.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-3 font-label text-xs uppercase tracking-widest text-darkBrown/60">
                      <span>{story.tag}</span>
                      <span>&bull;</span>
                      <span>{story.date}</span>
                    </div>
                    <h3 className="font-label text-lg uppercase leading-snug text-darkBrown group-hover:text-[#6A3317] transition-colors">
                      {story.title}
                    </h3>
                  </div>
                </Link>
              </BlockReveal>
            ))}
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
