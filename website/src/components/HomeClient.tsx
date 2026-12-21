'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import type { WebsiteCategoryDTO } from '@/lib/api';
import {
  BlockReveal,
  CoffeeBeanIntro,
  CupFrame,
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
import { MenuClient } from '@/components/MenuClient';
import { OffersCarousel } from '@/components/OffersCarousel';
import { useCartUI } from '@/context/CartUIContext';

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
  { image: '/images/spread-library.jpg', alt: 'Fizz & Brew Book Library Lounge' },
  { image: '/images/spread-storefront.jpg', alt: 'Fizz & Brew Storefront' },
  { image: '/images/spread-quotes.jpg', alt: 'Fizz & Brew Framed Quotes Wall' },
];

const BRANCHES = [
  {
    name: 'THE RESERVE ROASTERY',
    address: 'Flagship Espresso & Craft Fizz Bar',
    hours: 'ALL DAYS OPEN · 9:00 AM – 3:00 AM',
    image: '/images/branch-storefront.jpg',
    mapEmbedUrl: null as string | null,
    cta: 'ORDER PICKUP',
    href: '/#menu',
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
  initialCategories,
  initialFetchFailed,
  tickerItems = [],
}: {
  initialCategories: WebsiteCategoryDTO[];
  initialFetchFailed: boolean;
  tickerItems?: string[];
}) {
  const { menuTickerItems } = useCartUI();
  const ribbonItems =
    tickerItems.length > 0
      ? tickerItems
      : menuTickerItems.length > 0
        ? menuTickerItems
        : undefined;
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

  return (
    <div className="w-full overflow-x-clip">
      {/* 1. HERO SECTION — Centered Display Title + Curved Ticker Behind 3 Cups */}
      <section
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
        className="relative bg-[#27150A] text-textOnDark overflow-hidden pt-10 tablet:pt-14 desktop:pt-16"
      >
        {/* Illustrated Karachi & Fizz & Brew Sketch Backdrop */}
        <div className="pointer-events-none absolute inset-0 z-0">
          <img
            src="/images/hero-bg-sketch.jpg"
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-center opacity-45 select-none"
          />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 46% 38% at 50% 24%, rgba(35,18,8,0.62) 0%, transparent 100%), radial-gradient(ellipse 65% 55% at 50% 68%, rgba(226,184,107,0.12) 0%, transparent 70%), linear-gradient(180deg, rgba(43,23,11,0.72) 0%, rgba(43,23,11,0.46) 48%, rgba(39,21,10,0.84) 100%)',
            }}
          />
        </div>
        <CoffeeBeanIntro />
        <div className="relative z-10 mx-auto max-w-content px-5 tablet:px-[30px] text-center">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.45 }}
            className="mb-2 flex flex-col items-center gap-3 tablet:gap-4"
          >
            <img
              src="/images/logo-mark-cream.png"
              alt="Fizz & Brew"
              className="h-28 tablet:h-40 desktop:h-48 w-auto object-contain select-none drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
            />
            <h1
              className="font-extrabold uppercase tracking-[0.06em] text-textOnDark text-2xl tablet:text-4xl desktop:text-[44px] leading-none select-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.3)]"
              style={{ fontFamily: 'var(--font-montserrat), sans-serif' }}
            >
              FIZZ &amp; BREW
            </h1>
          </motion.div>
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
      <section className="bg-logo-pattern-warm py-[70px] tablet:py-[100px] desktop:py-[120px]">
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
              className="relative z-10 font-heading text-[84px] tablet:text-[138px] leading-[0.85] uppercase tracking-tight text-[#52311D] select-none [transform:perspective(520px)_rotateX(52deg)_rotateZ(-10deg)]"
            >
              FIZZ
            </p>
          </div>
        </div>
      </section>

      {/* 3. LIVE CAFE MENU — Full Interactive Menu Embedded on Home */}
      <section
        id="menu"
        className="bg-logo-pattern-toasted py-[60px] tablet:py-[80px] border-t border-[#D6BE9E]/70 scroll-mt-20"
      >
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] text-center mb-4">
          <SectionHeadingReveal
            text="CRAFT BREWS & FIZZ"
            as="h2"
            className="font-label text-4xl tablet:text-5xl desktop:text-[54px] uppercase leading-[1.08] tracking-[0.02em] text-darkBrown"
          />
        </div>

        <OffersCarousel />

        <MenuClient
          initialCategories={initialCategories}
          initialFetchFailed={initialFetchFailed}
          embedded
        />
      </section>

      {/* 4. EVERY CUP, PERFECTLY BREWED — 4 Dark Feature Cards Around Centered Floating Cup */}
      <section
        className="bg-darkBrown text-textOnDark py-[70px] tablet:py-[100px] overflow-hidden border-y border-primary/15"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 54%, rgba(226,184,107,0.16) 0%, rgba(59,35,20,0) 58%), linear-gradient(180deg, #3B2314 0%, #2B180C 100%)',
        }}
      >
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
                  <div className="w-full tablet:max-w-[265px] rounded-[12px] border border-primary/15 bg-gradient-to-b from-[#2E190D] to-[#231208] p-5 space-y-2 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(245,232,206,0.08)]">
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
                  <div className="w-full tablet:max-w-[265px] rounded-[12px] border border-primary/15 bg-gradient-to-b from-[#2E190D] to-[#231208] p-5 space-y-2 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(245,232,206,0.08)]">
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
      <section className="bg-logo-pattern-warm py-[70px] tablet:py-[100px] overflow-hidden">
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
      <section className="bg-logo-pattern-toasted py-[60px] tablet:py-[80px] border-t border-[#D6BE9E]/50">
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
                <div className="overflow-hidden rounded-card bg-gradient-to-b from-[#FCF6EA] to-[#F4E6CE] border border-[#DCC6A8] shadow-[0_12px_28px_-10px_rgba(42,23,11,0.16),inset_0_1px_0_rgba(255,255,255,0.6)]">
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
      <section className="bg-logo-pattern-warm py-[70px] tablet:py-[100px] overflow-hidden">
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
      <section className="bg-logo-pattern-toasted pt-[60px] pb-[90px] tablet:pt-[80px] tablet:pb-[110px] border-t border-[#D6BE9E]/50">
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

    </div>
  );
}
