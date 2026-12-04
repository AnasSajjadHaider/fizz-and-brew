'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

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
  className = '',
}: {
  children: React.ReactNode;
  amplitude?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => cupFrame(ref.current, { amplitude }), [amplitude]);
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
 */
export function HeroTitleReveal({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  const shouldReduce = useReducedMotion();
  const words = text.split(' ');

  if (shouldReduce) {
    return <h1 className={className}>{text}</h1>;
  }

  return (
    <h1 className={className} aria-label={text}>
      {words.map((word, idx) => (
        <React.Fragment key={idx}>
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
          {idx < words.length - 1 && ' '}
        </React.Fragment>
      ))}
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
