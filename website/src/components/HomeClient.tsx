'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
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
  { image: '/images/choose-card-1.png', alt: 'Inside Fizz & Brew Roastery' },
  { image: '/images/ambiance-2.png', alt: 'Evening Espresso & Fizz Bar' },
];

const BRANCHES = [
  {
    name: 'THE RESERVE ROASTERY',
    address: 'Flagship Espresso & Craft Fizz Bar',
    hours: 'ALL DAYS OPEN · 9:00 AM – 3:00 AM',
    image: '/images/ambiance-1.png',
    mapEmbedUrl: null as string | null,
    cta: 'ORDER PICKUP',
    href: '/menu',
    external: false,
  },
  {
    name: 'FIZZ & BREW',
    address: '',
    hours: 'ALL DAYS OPEN · 9:00 AM – 3:00 AM',
    image: null as string | null,
    mapEmbedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3618.27125413647!2d67.08672461216784!3d24.922827642665123!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3eb33f6f4c7c05ab%3A0x51ceb4fec3836041!2sFizz%20%26%20Brew!5e0!3m2!1sen!2s!4v1796488943382!5m2!1sen!2s',
    cta: 'GET DIRECTIONS',
    href: 'https://www.google.com/maps/search/?api=1&query=24.9228276,67.0867246',
    external: true,
  },
];

const TESTIMONIALS = [
  {
    quote:
      'A TRULY POLISHED EXPERIENCE. THE SERVICE FEELS EFFORTLESS, RELIABLE, AND CAREFULLY DESIGNED. EVERYTHING WORKS TOGETHER PERFECTLY. I WOULD HIGHLY RECOMMEND IT.',
    author: 'AYESHA KHAN',
  },
  {
    quote:
      'THE ESPRESSO TONIC AND ICED SPANISH LATTE ARE UNMATCHED. ORDERING ONLINE ON MY WAY TO THE CAFE SAVES ME TEN MINUTES EVERY SINGLE MORNING.',
    author: 'ZAINAB RAZA',
  },
  {
    quote:
      'FROM THE FIRST SIP TO LIVE ORDER TRACKING, EVERYTHING FEELS THOUGHTFUL AND FAST. RICH ESPRESSO THAT ACTUALLY CUTS THROUGH MILK.',
    author: 'HIRA TARIQ',
  },
];

export function HomeClient({
  featuredProducts,
  tickerItems = [],
}: {
  featuredProducts: WebsiteProductDTO[];
  tickerItems?: string[];
}) {
  const { openCart, menuTickerItems } = useCartUI();
  const ribbonItems =
    tickerItems.length > 0
      ? tickerItems
      : menuTickerItems.length > 0
        ? menuTickerItems
        : undefined;
  const [selectedProduct, setSelectedProduct] = useState<WebsiteProductDTO | null>(null);
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  const cup1Ref = useRef<HTMLDivElement | null>(null);
  const cup2Ref = useRef<HTMLDivElement | null>(null);
  const cup3Ref = useRef<HTMLDivElement | null>(null);

  const shouldReduceMotion = useReducedMotion();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 110, damping: 22 });
  const smoothY = useSpring(mouseY, { stiffness: 110, damping: 22 });

  const sideCupX = useTransform(smoothX, [-1, 1], [-14, 14]);
  const sideCupY = useTransform(smoothY, [-1, 1], [-10, 10]);
  const centerCupX = useTransform(smoothX, [-1, 1], [-22, 22]);
  const centerCupY = useTransform(smoothY, [-1, 1], [-14, 14]);

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (shouldReduceMotion || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouseX.set(Math.max(-1, Math.min(1, nx)));
    mouseY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handleHeroPointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  useEffect(() => {
    const cleanupCups = heroCups([cup1Ref.current, cup2Ref.current, cup3Ref.current], {
      stagger: 120,
      delay: 1050,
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
      {/* 1. HERO SECTION — Centered Display Title + Curved Ticker Behind 3 Cups */}
      <section
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
        className="relative bg-darkBrown text-textOnDark overflow-hidden pt-10 tablet:pt-14 desktop:pt-16"
      >
        <CoffeeBeanIntro />
        <div className="relative z-10 mx-auto max-w-content px-5 tablet:px-[30px] text-center">
          <HeroTitleReveal
            text={'YOUR DAILY\nCOFFEE RITUAL'}
            className="mx-auto max-w-[760px] font-label text-5xl tablet:text-7xl desktop:text-[84px] uppercase leading-[1.06] tracking-[0.02em] text-textOnDark"
          />
        </div>

        {/* Curved Ticker + Overlapping 3 Cups */}
        <div className="relative mt-4 tablet:mt-6 min-h-[260px] tablet:min-h-[380px] desktop:min-h-[420px] flex items-end justify-center">
          {/* Curved Drink Ticker behind cups */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
            <HeroRibbonTicker items={ribbonItems} separator="  -  " speed={75} />
          </div>

          {/* 3 Hero Cups fanned at bottom center */}
          <div className="relative z-20 flex items-end justify-center -mb-10 tablet:-mb-16 desktop:-mb-20 px-4">
            <div ref={cup1Ref} className="relative z-10 -mr-4 tablet:-mr-8">
              <motion.div
                style={shouldReduceMotion ? undefined : { x: sideCupX, y: sideCupY }}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.07, y: -10 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="translate-y-2 -rotate-3 w-[125px] tablet:w-[210px] desktop:w-[245px] cursor-pointer"
              >
                <CupFrame amplitude={7} duration={4200}>
                  <img
                    src="/images/hero-cup-1.png"
                    alt="Iced Latte Cup"
                    className="w-full h-auto object-contain select-none"
                  />
                </CupFrame>
              </motion.div>
            </div>

            <div ref={cup2Ref} className="relative z-30">
              <motion.div
                style={shouldReduceMotion ? undefined : { x: centerCupX, y: centerCupY }}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.07, y: -12 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="-translate-y-4 rotate-6 w-[155px] tablet:w-[250px] desktop:w-[295px] cursor-pointer"
              >
                <CupFrame amplitude={9} duration={3600}>
                  <img
                    src="/images/hero-cup-2.png"
                    alt="Signature Fizz & Brew Cup"
                    className="w-full h-auto object-contain select-none"
                  />
                </CupFrame>
              </motion.div>
            </div>

            <div ref={cup3Ref} className="relative z-10 -ml-4 tablet:-ml-8">
              <motion.div
                style={shouldReduceMotion ? undefined : { x: sideCupX, y: sideCupY }}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.07, y: -10 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="translate-y-2 rotate-3 w-[125px] tablet:w-[210px] desktop:w-[245px] cursor-pointer"
              >
                <CupFrame amplitude={6} duration={4500}>
                  <img
                    src="/images/hero-cup-3.png"
                    alt="Cold Brew Cup"
                    className="w-full h-auto object-contain select-none"
                  />
                </CupFrame>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BRAND STATEMENT (Scroll Word Scrub + Inline Pills + 3D Cup on FIZZ) */}
      <section className="bg-white py-[70px] tablet:py-[100px] desktop:py-[120px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-14 tablet:space-y-18">
          <div className="mx-auto max-w-[700px] text-center">
            <ScrollWordReveal
              tokens={STATEMENT_TOKENS}
              className="font-label text-2xl tablet:text-4xl desktop:text-[44px] uppercase leading-[1.32] tracking-[0.02em] text-darkBrown"
            />
          </div>

          {/* Centered Cup sitting on 3D perspective FIZZ wordmark */}
          <div className="relative mx-auto flex max-w-[520px] flex-col items-center justify-center pt-4">
            <ScrollParallaxCup className="relative z-20 -mb-16 tablet:-mb-20">
              <CupFrame amplitude={6}>
                <img
                  src="/images/hero-cup-2.png"
                  alt="Fizz & Brew Signature Cup"
                  className="h-[190px] tablet:h-[235px] w-auto object-contain -rotate-12 drop-shadow-xl select-none"
                />
              </CupFrame>
            </ScrollParallaxCup>
            <p
              aria-hidden="true"
              className="relative z-10 font-heading text-[84px] tablet:text-[138px] leading-[0.85] uppercase tracking-tight text-[#6A3317] select-none [transform:perspective(520px)_rotateX(52deg)_rotateZ(-10deg)]"
            >
              FIZZ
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
              className="font-label text-4xl tablet:text-5xl desktop:text-[54px] uppercase leading-[1.08] tracking-[0.02em] text-darkBrown"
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
        <div className="mx-auto max-w-[1040px] px-5 tablet:px-[30px] space-y-14">
          <div className="text-center">
            <SectionHeadingReveal
              text="EVERY CUP, PERFECTLY BREWED"
              as="h2"
              className="mx-auto max-w-[440px] font-label text-4xl tablet:text-5xl desktop:text-[54px] uppercase leading-[1.08] tracking-[0.02em] text-textOnDark"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-12 items-center gap-6 tablet:gap-4">
            {/* Left 2 Cards */}
            <div className="tablet:col-span-4 flex flex-col gap-10 tablet:gap-16 items-stretch tablet:items-end">
              {BREW_PILLARS_LEFT.map((pillar, idx) => (
                <BlockReveal
                  key={pillar.title}
                  rise={24}
                  delay={idx * 0.1}
                  className={idx === 0 ? 'tablet:-translate-x-6' : 'tablet:translate-x-2'}
                >
                  <div className="w-full tablet:max-w-[265px] rounded-[12px] bg-deepBrown p-5 space-y-2">
                    <h3 className="font-label text-base uppercase tracking-wider text-textOnDark">
                      {pillar.title}
                    </h3>
                    <p className="font-body text-xs tablet:text-sm text-textOnDark/75 leading-relaxed">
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
                    className="h-[260px] tablet:h-[340px] w-auto object-contain rotate-3 drop-shadow-2xl select-none"
                  />
                </CupFrame>
              </ScrollParallaxCup>
            </div>

            {/* Right 2 Cards */}
            <div className="tablet:col-span-4 flex flex-col gap-10 tablet:gap-16 items-stretch tablet:items-start">
              {BREW_PILLARS_RIGHT.map((pillar, idx) => (
                <BlockReveal
                  key={pillar.title}
                  rise={24}
                  delay={idx * 0.1}
                  className={idx === 0 ? 'tablet:-translate-x-2' : 'tablet:translate-x-6'}
                >
                  <div className="w-full tablet:max-w-[265px] rounded-[12px] bg-deepBrown p-5 space-y-2">
                    <h3 className="font-label text-base uppercase tracking-wider text-textOnDark">
                      {pillar.title}
                    </h3>
                    <p className="font-body text-xs tablet:text-sm text-textOnDark/75 leading-relaxed">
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
              className="mx-auto max-w-[440px] font-label text-4xl tablet:text-5xl desktop:text-[54px] uppercase leading-[1.08] tracking-[0.02em] text-darkBrown"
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
              className="font-label text-4xl tablet:text-5xl desktop:text-[54px] uppercase leading-[1.08] tracking-[0.02em] text-darkBrown"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-2 gap-8">
            {BRANCHES.map((branch, idx) => (
              <PhotoReveal key={branch.name} delay={idx * 120}>
                <div className="overflow-hidden rounded-card bg-warmWhite border border-hairline">
                  <div className="h-[240px] tablet:h-[300px] w-full overflow-hidden">
                    {branch.mapEmbedUrl ? (
                      <iframe
                        src={branch.mapEmbedUrl}
                        title={`${branch.name} Map`}
                        className="h-full w-full border-0 transition-transform duration-500 hover:scale-105"
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    ) : (
                      <img
                        src={branch.image ?? '/images/ambiance-1.png'}
                        alt={branch.name}
                        className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                    )}
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-label text-xl uppercase tracking-wide text-darkBrown">
                        {branch.name}
                      </h3>
                      {branch.external ? (
                        <a
                          href={branch.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center justify-center rounded-pill bg-primary px-5 font-label text-xs uppercase tracking-widest text-darkBrown transition-colors hover:bg-darkBrown hover:text-textOnDark"
                        >
                          {branch.cta}
                        </a>
                      ) : (
                        <Link
                          href={branch.href}
                          className="inline-flex min-h-[36px] items-center justify-center rounded-pill bg-primary px-5 font-label text-xs uppercase tracking-widest text-darkBrown transition-colors hover:bg-darkBrown hover:text-textOnDark"
                        >
                          {branch.cta}
                        </Link>
                      )}
                    </div>
                    <div className="flex flex-col tablet:flex-row tablet:items-center justify-between gap-2 pt-2 border-t border-hairline font-label text-xs uppercase tracking-wider text-darkBrown/70">
                      {branch.address ? <span>{branch.address}</span> : <span />}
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
              className="mx-auto max-w-[330px] font-label text-4xl tablet:text-5xl desktop:text-[54px] uppercase leading-[1.08] tracking-[0.02em] text-darkBrown"
            />
          </div>

          <div className="relative mx-auto max-w-[560px] py-6">
            {/* Coffee splashes + flying beans bursting on both sides of the tray */}
            <img
              src="/images/splash-left.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none hidden tablet:block absolute -left-36 top-1/2 -translate-y-1/2 h-[220px] w-auto object-contain select-none z-0"
            />
            <img
              src="/images/splash-right.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none hidden tablet:block absolute -right-36 top-1/2 -translate-y-1/2 h-[220px] w-auto object-contain select-none z-0"
            />

            {/* Dark Wood / Espresso Tray */}
            <div
              className="relative z-10 overflow-hidden rounded-[18px] border-[6px] border-[#4A2413] shadow-[inset_0_0_0_2px_#230F06,inset_0_6px_18px_rgba(0,0,0,0.72),0_18px_36px_rgba(0,0,0,0.24)] p-7 tablet:p-10 text-textOnDark"
              style={{
                backgroundColor: '#3A1B0D',
                backgroundImage:
                  'repeating-linear-gradient(180deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 6px), linear-gradient(180deg, #4C2614 0%, #37190B 55%, #2A1207 100%)',
              }}
            >
              <span className="font-heading text-4xl tablet:text-5xl leading-none text-primary select-none">
                &ldquo;
              </span>

              <div className="mt-2 min-h-[145px] flex flex-col justify-between">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTestimonial}
                    initial={shouldReduceMotion ? undefined : { opacity: 0, x: 24 }}
                    animate={shouldReduceMotion ? undefined : { opacity: 1, x: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, x: -24 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <p className="font-label text-base tablet:text-lg uppercase leading-relaxed tracking-wide text-textOnDark">
                      &ldquo;{TESTIMONIALS[activeTestimonial].quote}&rdquo;
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-6 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-label text-sm uppercase tracking-widest text-textOnDark">
                      {TESTIMONIALS[activeTestimonial].author}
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
                        className={`h-2.5 rounded-pill transition-all duration-300 ${
                          idx === activeTestimonial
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
      <section className="bg-white pt-[60px] pb-[90px] tablet:pt-[80px] tablet:pb-[110px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-10">
          <div className="text-center">
            <SectionHeadingReveal
              text="EVERYTHING YOU NEED TO KNOW"
              as="h2"
              className="mx-auto max-w-[440px] font-label text-4xl tablet:text-5xl desktop:text-[54px] uppercase leading-[1.08] tracking-[0.02em] text-darkBrown"
            />
          </div>
          <div className="mx-auto max-w-[680px]">
            <FaqAccordion />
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
