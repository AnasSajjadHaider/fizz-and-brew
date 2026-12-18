'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * 1. photoReveal: Reveals a photo container with a smooth clip/opacity/scale settle
 * when it enters the viewport (plays once).
 */
export function photoReveal(
  el: HTMLElement | null,
  options?: { delay?: number; duration?: number; threshold?: number }
): () => void {
  if (!el) return () => {};
  const { delay = 0, duration = 650, threshold = 0.25 } = options ?? {};

  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'none';
    return () => {};
  }

  el.style.opacity = '0';
  el.style.transform = 'translateY(20px) scale(0.97)';
  el.style.willChange = 'opacity, transform';

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const anim = el.animate(
            [
              { opacity: 0, transform: 'translateY(20px) scale(0.97)' },
              { opacity: 1, transform: 'translateY(0px) scale(1)' },
            ],
            {
              duration,
              delay,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'forwards',
            }
          );
          anim.onfinish = () => {
            el.style.opacity = '1';
            el.style.transform = 'none';
            el.style.willChange = 'auto';
          };
          observer.disconnect();
          break;
        }
      }
    },
    { threshold }
  );

  observer.observe(el);
  return () => observer.disconnect();
}

/**
 * 2. pillReveal: Pops in pill badges / CTAs with a crisp upward settle.
 */
export function pillReveal(
  el: HTMLElement | null,
  options?: { delay?: number; duration?: number; threshold?: number }
): () => void {
  if (!el) return () => {};
  const { delay = 0, duration = 450, threshold = 0.3 } = options ?? {};

  if (prefersReducedMotion()) {
    el.style.opacity = '1';
    el.style.transform = 'none';
    return () => {};
  }

  el.style.opacity = '0';
  el.style.transform = 'translateY(14px) scale(0.95)';

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const anim = el.animate(
            [
              { opacity: 0, transform: 'translateY(14px) scale(0.95)' },
              { opacity: 1, transform: 'translateY(0px) scale(1)' },
            ],
            {
              duration,
              delay,
              easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
              fill: 'forwards',
            }
          );
          anim.onfinish = () => {
            el.style.opacity = '1';
            el.style.transform = 'none';
          };
          observer.disconnect();
          break;
        }
      }
    },
    { threshold }
  );

  observer.observe(el);
  return () => observer.disconnect();
}

/**
 * 3. photoSettle: Gentle continuous scroll-linked parallax/settle on feature images.
 */
export function photoSettle(
  el: HTMLElement | null,
  options?: { range?: number }
): () => void {
  if (!el || prefersReducedMotion()) return () => {};
  const range = options?.range ?? 18;
  let rafId = 0;

  const update = () => {
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    const progress = Math.min(Math.max((vh - rect.top) / (vh + rect.height), 0), 1);
    const offset = (0.5 - progress) * range * 2;
    el.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
    rafId = 0;
  };

  const onScroll = () => {
    if (!rafId) {
      rafId = requestAnimationFrame(update);
    }
  };

  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    window.removeEventListener('scroll', onScroll);
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * 4. heroCups: Orchestrates staggered entrance + subtle float for hero cup imagery.
 */
export function heroCups(
  elements: Array<HTMLElement | null>,
  options?: { stagger?: number; delay?: number }
): () => void {
  const valid = elements.filter((el): el is HTMLElement => Boolean(el));
  if (valid.length === 0) return () => {};
  const { stagger = 110, delay = 250 } = options ?? {};

  if (prefersReducedMotion()) {
    valid.forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    return () => {};
  }

  const animations: Animation[] = [];
  valid.forEach((el, idx) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(28px) scale(0.94)';
    const anim = el.animate(
      [
        { opacity: 0, transform: 'translateY(28px) scale(0.94)' },
        { opacity: 1, transform: 'translateY(0px) scale(1)' },
      ],
      {
        duration: 680,
        delay: delay + idx * stagger,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    );
    animations.push(anim);
  });

  return () => {
    animations.forEach((a) => a.cancel());
  };
}

/**
 * 5. textScrub: Scroll-progress horizontal or opacity scrub on a target text element.
 */
export function textScrub(
  el: HTMLElement | null,
  options?: { maxShift?: number }
): () => void {
  if (!el || prefersReducedMotion()) return () => {};
  const maxShift = options?.maxShift ?? 24;
  let rafId = 0;

  const update = () => {
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    const progress = Math.min(Math.max((vh - rect.top) / (vh + rect.height), 0), 1);
    const shift = (0.5 - progress) * maxShift * 2;
    el.style.transform = `translate3d(${shift.toFixed(2)}px, 0, 0)`;
    rafId = 0;
  };

  const onScroll = () => {
    if (!rafId) {
      rafId = requestAnimationFrame(update);
    }
  };

  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    window.removeEventListener('scroll', onScroll);
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * 6. cupHover: Tactile hover lift/tilt on cup cards and interactive product imagery.
 */
export function cupHover(
  el: HTMLElement | null,
  options?: { lift?: number; scale?: number }
): () => void {
  if (!el || prefersReducedMotion()) return () => {};
  const { lift = -6, scale = 1.03 } = options ?? {};

  const onEnter = () => {
    el.animate(
      [
        { transform: el.style.transform || 'translateY(0px) scale(1)' },
        { transform: `translateY(${lift}px) scale(${scale})` },
      ],
      { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
    );
  };

  const onLeave = () => {
    el.animate(
      [
        { transform: `translateY(${lift}px) scale(${scale})` },
        { transform: 'translateY(0px) scale(1)' },
      ],
      { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
    );
  };

  el.addEventListener('pointerenter', onEnter);
  el.addEventListener('pointerleave', onLeave);
  return () => {
    el.removeEventListener('pointerenter', onEnter);
    el.removeEventListener('pointerleave', onLeave);
  };
}

/**
 * 7. cupFrame: Subtle breathing/idle frame animation for hero/showcase cup containers.
 */
export function cupFrame(
  el: HTMLElement | null,
  options?: { amplitude?: number; duration?: number }
): () => void {
  if (!el || prefersReducedMotion()) return () => {};
  const { amplitude = 5, duration = 3600 } = options ?? {};

  const anim = el.animate(
    [
      { transform: 'translate3d(0, 0px, 0)' },
      { transform: `translate3d(0, -${amplitude}px, 0)` },
      { transform: 'translate3d(0, 0px, 0)' },
    ],
    {
      duration,
      iterations: Infinity,
      easing: 'ease-in-out',
    }
  );

  return () => anim.cancel();
}

/* ============================================================================
 * React Wrapper Components for Declarative Usage in Next.js Pages
 * ============================================================================ */

export function PhotoReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => photoReveal(ref.current, { delay }), [delay]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function PillReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => pillReveal(ref.current, { delay }), [delay]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function PhotoSettle({
  children,
  range = 18,
  className = '',
}: {
  children: React.ReactNode;
  range?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => photoSettle(ref.current, { range }), [range]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function CupHover({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => cupHover(ref.current), []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function CupFrame({
  children,
  amplitude = 5,
  duration = 3600,
  className = '',
}: {
  children: React.ReactNode;
  amplitude?: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => cupFrame(ref.current, { amplitude, duration }), [amplitude, duration]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * SectionHeadingReveal: Per letter · fade + 10px rise + 10px blur · spring 0.4s · 0.05s stagger
 * (scroll-triggered, plays once).
 */
export function SectionHeadingReveal({
  text,
  as: Tag = 'h2',
  className = '',
}: {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4';
  className?: string;
}) {
  const shouldReduce = useReducedMotion();
  const [hasEntered, setHasEntered] = useState(false);
  const containerRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (shouldReduce) {
      setHasEntered(true);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHasEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldReduce]);

  if (shouldReduce) {
    return <Tag className={className}>{text}</Tag>;
  }

  const words = text.split(' ');
  let charIndex = 0;

  return (
    <Tag ref={containerRef} className={className} aria-label={text}>
      {words.map((word, wIdx) => (
        <span key={wIdx} className="inline-block whitespace-nowrap">
          {Array.from(word).map((char, cIdx) => {
            const idx = charIndex++;
            return (
              <motion.span
                key={`${wIdx}-${cIdx}`}
                aria-hidden="true"
                className="inline-block"
                initial={{ opacity: 0, y: 10, filter: 'blur(10px)' }}
                animate={
                  hasEntered
                    ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                    : { opacity: 0, y: 10, filter: 'blur(10px)' }
                }
                transition={{
                  type: 'spring',
                  duration: 0.4,
                  bounce: 0.15,
                  delay: idx * 0.05,
                }}
              >
                {char}
              </motion.span>
            );
          })}
          {wIdx < words.length - 1 && (
            <span aria-hidden="true" className="inline-block">
              {'\u00A0'}
            </span>
          )}
        </span>
      ))}
    </Tag>
  );
}

/**
 * HeroTitleReveal: Per word · fade + 10px rise + 10px blur · spring 400/100 · 0.6s delay (on page load).
 * Supports explicit "\n" line breaks.
 */
export function HeroTitleReveal({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  const shouldReduce = useReducedMotion();
  const lines = text.split('\n');

  if (shouldReduce) {
    return (
      <h1 className={className}>
        {lines.map((line, lIdx) => (
          <React.Fragment key={lIdx}>
            {line}
            {lIdx < lines.length - 1 && <br />}
          </React.Fragment>
        ))}
      </h1>
    );
  }

  let wordCounter = 0;

  return (
    <h1 className={className} aria-label={text.replace(/\n/g, ' ')}>
      {lines.map((line, lIdx) => {
        const words = line.split(' ');
        return (
          <span key={lIdx} className="block">
            {words.map((word, wIdx) => {
              const idx = wordCounter++;
              return (
                <React.Fragment key={`${lIdx}-${wIdx}`}>
                  <motion.span
                    aria-hidden="true"
                    className="inline-block"
                    initial={{ opacity: 0, y: 10, filter: 'blur(10px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    transition={{
                      type: 'spring',
                      stiffness: 400,
                      damping: 100,
                      delay: 0.6 + idx * 0.08,
                    }}
                  >
                    {word}
                  </motion.span>
                  {wIdx < words.length - 1 && ' '}
                </React.Fragment>
              );
            })}
          </span>
        );
      })}
    </h1>
  );
}

/**
 * BlockReveal: Fade + 24 / 32 / 40px rise · spring 150/40/1 · 0–0.5s delays in 0.1s steps (threshold 50%).
 */
export function BlockReveal({
  children,
  rise = 24,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  rise?: 24 | 32 | 40;
  delay?: number;
  className?: string;
}) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: rise }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{
        type: 'spring',
        stiffness: 150,
        damping: 40,
        mass: 1,
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * CoffeeBeanIntro: Full-screen brand preloader bar followed by the split coffee-bean curtain reveal.
 */
export function CoffeeBeanIntro() {
  const shouldReduce = useReducedMotion();
  const [showLoader, setShowLoader] = useState(true);
  const [showBean, setShowBean] = useState(true);

  useEffect(() => {
    if (shouldReduce) {
      setShowLoader(false);
      setShowBean(false);
      return;
    }
    const loaderTimer = window.setTimeout(() => setShowLoader(false), 950);
    const beanTimer = window.setTimeout(() => setShowBean(false), 2350);
    return () => {
      window.clearTimeout(loaderTimer);
      window.clearTimeout(beanTimer);
    };
  }, [shouldReduce]);

  if (shouldReduce) return null;

  return (
    <>
      {showLoader && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-darkBrown px-6"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.25, delay: 0.7, ease: 'easeOut' }}
        >
          <div className="flex flex-col items-center gap-4">
            <div className="flex flex-col items-center gap-2.5">
              <img
                src="/images/logo-mark-cream.png"
                alt="Fizz & Brew"
                className="h-20 tablet:h-24 w-auto object-contain select-none"
              />
              <span
                className="font-extrabold uppercase tracking-[0.06em] text-textOnDark text-xl tablet:text-2xl leading-none select-none"
                style={{ fontFamily: 'var(--font-montserrat), sans-serif' }}
              >
                FIZZ &amp; BREW
              </span>
            </div>

            <div className="h-[2px] w-[150px] overflow-hidden rounded-pill bg-textOnDark/20">
              <motion.div
                className="h-full bg-primary"
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            <p className="font-label text-xs uppercase tracking-[0.25em] text-textOnDark/85">
              FUEL YOUR MOMENT
            </p>
          </div>
        </motion.div>
      )}

      {showBean && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex justify-center"
        >
          <div className="relative flex h-full w-full max-w-[920px] overflow-hidden">
            {/* Left Bean Curtain */}
            <motion.div
              className="relative flex h-full w-1/2 justify-end overflow-hidden bg-darkBrown"
              initial={{ x: '0%' }}
              animate={{ x: '-102%' }}
              transition={{ duration: 1.15, delay: 0.9, ease: [0.65, 0, 0.35, 1] }}
            >
              <img
                src="/images/hero-splash-left.png"
                alt=""
                className="h-full w-auto max-w-none object-contain select-none"
              />
            </motion.div>

            {/* Right Bean Curtain */}
            <motion.div
              className="relative flex h-full w-1/2 justify-start overflow-hidden bg-darkBrown"
              initial={{ x: '0%' }}
              animate={{ x: '102%' }}
              transition={{ duration: 1.15, delay: 0.9, ease: [0.65, 0, 0.35, 1] }}
            >
              <img
                src="/images/hero-splash-right.png"
                alt=""
                className="h-full w-auto max-w-none object-contain select-none"
              />
            </motion.div>
          </div>
        </div>
      )}
    </>
  );
}

export type StatementToken =
  | { type: 'word'; text: string }
  | { type: 'pill'; image: string; alt: string };

function ScrollWordItem({
  token,
  progress,
  range,
}: {
  token: StatementToken;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.22, 1]);

  if (token.type === 'pill') {
    return (
      <motion.span
        style={{ opacity }}
        className="mx-1.5 inline-flex h-[30px] w-[58px] tablet:h-[38px] tablet:w-[76px] overflow-hidden rounded-pill align-middle -translate-y-[2px]"
      >
        <img
          src={token.image}
          alt={token.alt}
          className="h-full w-full object-cover select-none"
        />
      </motion.span>
    );
  }

  return (
    <motion.span style={{ opacity }} className="inline-block mr-[0.28em]">
      {token.text}
    </motion.span>
  );
}

/**
 * ScrollWordReveal: Scrubs each word and inline pill from dimmed to full opacity on scroll.
 */
export function ScrollWordReveal({
  tokens,
  className = '',
}: {
  tokens: StatementToken[];
  className?: string;
}) {
  const shouldReduce = useReducedMotion();
  const containerRef = useRef<HTMLParagraphElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.88', 'center 0.42'],
  });

  if (shouldReduce) {
    return (
      <p className={className}>
        {tokens.map((t, i) =>
          t.type === 'pill' ? (
            <span
              key={i}
              className="mx-1.5 inline-flex h-[30px] w-[58px] tablet:h-[38px] tablet:w-[76px] overflow-hidden rounded-pill align-middle -translate-y-[2px]"
            >
              <img src={t.image} alt={t.alt} className="h-full w-full object-cover select-none" />
            </span>
          ) : (
            <span key={i} className="inline-block mr-[0.28em]">
              {t.text}
            </span>
          )
        )}
      </p>
    );
  }

  const total = tokens.length;

  return (
    <p ref={containerRef} className={className}>
      {tokens.map((token, idx) => {
        const start = idx / total;
        const end = Math.min(1, start + 1.8 / total);
        return (
          <ScrollWordItem
            key={idx}
            token={token}
            progress={scrollYProgress}
            range={[start, end]}
          />
        );
      })}
    </p>
  );
}

/**
 * ScrollSpreadGallery: Starts stacked in the center and fans out horizontally as user scrolls.
 */
export function ScrollSpreadGallery({
  cards,
}: {
  cards: Array<{ image: string; alt: string; caption?: string }>;
}) {
  const shouldReduce = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.9', 'center 0.42'],
  });

  const leftX = useTransform(scrollYProgress, [0, 1], [0, -310]);
  const leftRotate = useTransform(scrollYProgress, [0, 1], [0, -5]);
  const leftScale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);

  const rightX = useTransform(scrollYProgress, [0, 1], [0, 310]);
  const rightRotate = useTransform(scrollYProgress, [0, 1], [0, 5]);
  const rightScale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);

  const centerScale = useTransform(scrollYProgress, [0, 1], [0.96, 1.03]);
  const badgeY = useTransform(scrollYProgress, [0, 1], [40, -18]);
  const badgeOpacity = useTransform(scrollYProgress, [0.15, 0.75], [0, 1]);

  if (shouldReduce || cards.length < 3) {
    return (
      <div className="grid grid-cols-1 tablet:grid-cols-3 gap-6">
        {cards.map((c) => (
          <div key={c.alt} className="overflow-hidden rounded-card border border-hairline">
            <img src={c.image} alt={c.alt} className="h-[340px] w-full object-cover" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div ref={ref} className="relative py-8">
      {/* Top floating emblem badge */}
      <motion.div
        style={{ y: badgeY, opacity: badgeOpacity }}
        className="mb-6 flex justify-center"
      >
        <div className="inline-flex items-center gap-3 rounded-pill bg-darkBrown px-5 py-2 text-textOnDark border border-primary/30">
          <img src="/images/statement-pill-1.png" alt="" className="h-7 w-auto object-contain" />
          <span className="font-label text-lg tracking-wider uppercase text-textOnDark">
            FIZZ &amp; BREW
          </span>
          <img src="/images/statement-pill-2.png" alt="" className="h-7 w-auto object-contain" />
        </div>
      </motion.div>

      {/* Desktop interactive spread stack */}
      <div className="hidden tablet:flex relative h-[380px] items-center justify-center">
        <motion.div
          style={{ x: leftX, rotate: leftRotate, scale: leftScale }}
          className="absolute z-10 w-[260px] h-[340px] overflow-hidden rounded-card border border-hairline bg-warmWhite shadow-lg"
        >
          <img src={cards[0].image} alt={cards[0].alt} className="h-full w-full object-cover" />
        </motion.div>

        <motion.div
          style={{ scale: centerScale }}
          className="relative z-20 w-[280px] h-[360px] overflow-hidden rounded-card border border-hairline bg-warmWhite shadow-xl"
        >
          <img src={cards[1].image} alt={cards[1].alt} className="h-full w-full object-cover" />
        </motion.div>

        <motion.div
          style={{ x: rightX, rotate: rightRotate, scale: rightScale }}
          className="absolute z-10 w-[260px] h-[340px] overflow-hidden rounded-card border border-hairline bg-warmWhite shadow-lg"
        >
          <img src={cards[2].image} alt={cards[2].alt} className="h-full w-full object-cover" />
        </motion.div>
      </div>

      {/* Mobile clean grid fallback */}
      <div className="grid grid-cols-1 gap-5 tablet:hidden">
        {cards.map((c) => (
          <div key={c.alt} className="overflow-hidden rounded-card border border-hairline">
            <img src={c.image} alt={c.alt} className="h-[260px] w-full object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * ScrollParallaxCup: Gently tilts and floats a showcase cup based on scroll progress.
 */
export function ScrollParallaxCup({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduce = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [24, -24]);
  const rotate = useTransform(scrollYProgress, [0, 1], [-5, 5]);

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div ref={ref} style={{ y, rotate }} className={className}>
      {children}
    </motion.div>
  );
}
