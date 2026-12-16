'use client';

import React, { useEffect, useId, useMemo, useRef } from 'react';

const PATH =
  'M-1105.7 1623.1 L16.0 966.0 C32.0 956.6 72.0 934.7 112.0 909.7 C152.0 884.7 216.0 843.2 256.0 816.0 C296.0 788.8 320.0 767.1 352.0 746.6 C384.0 726.1 416.0 709.3 448.0 693.2 C480.0 677.1 512.0 662.4 544.0 649.8 C576.0 637.1 608.0 626.1 640.0 617.1 C672.0 608.2 704.0 601.0 736.0 595.8 C768.0 590.6 800.0 587.3 832.0 586.0 C864.0 584.8 896.0 585.6 928.0 588.3 C960.0 591.1 992.0 596.0 1024.0 602.6 C1056.0 609.1 1088.0 617.8 1120.0 627.7 C1152.0 637.5 1184.0 649.4 1216.0 661.6 C1248.0 673.8 1280.0 687.5 1312.0 700.9 C1344.0 714.3 1376.0 728.7 1408.0 741.9 C1440.0 755.1 1472.0 768.5 1504.0 780.1 C1536.0 791.8 1568.0 802.7 1600.0 811.8 C1632.0 820.9 1664.0 828.7 1696.0 834.5 C1728.0 840.3 1760.0 844.3 1792.0 846.6 C1824.0 848.8 1856.0 849.2 1888.0 847.9 C1920.0 846.7 1952.0 843.5 1984.0 839.1 C2016.0 834.6 2048.0 828.5 2080.0 821.2 C2112.0 814.0 2144.0 805.3 2176.0 795.6 C2208.0 785.8 2240.0 774.7 2272.0 762.6 C2304.0 750.6 2336.0 737.3 2368.0 723.1 C2400.0 708.9 2432.0 693.6 2464.0 677.5 C2496.0 661.3 2528.0 644.2 2560.0 626.2 C2592.0 608.2 2624.0 589.1 2656.0 569.4 C2688.0 549.7 2720.0 524.8 2752.0 508.1 C2784.0 491.4 2832.0 475.6 2848.0 469.0 L4052.2 -20.7';

const DEFAULT_ITEMS = [
  'HOT COFFEE',
  'ICED COFFEE',
  'FRAPPES',
  'FIZZ & MOCKTAIL SODAS',
  'GELATO & ICE CREAM',
  'SHAKES',
  'FALOODA',
];

export interface HeroRibbonTickerProps {
  items?: string[];
  bandColor?: string;
  textColor?: string;
  fontSize?: number;
  letterSpacing?: number;
  thickness?: number;
  baselineShift?: number;
  speed?: number;
  direction?: 'left' | 'right';
  separator?: string;
  className?: string;
}

export function HeroRibbonTicker({
  items = DEFAULT_ITEMS,
  bandColor = '#3D180A',
  textColor = '#FFE7AD',
  fontSize = 71,
  letterSpacing = 1.2,
  thickness = 135,
  baselineShift = 25,
  speed = 70,
  direction = 'right',
  separator = '  \u2022  ',
  className = '',
}: HeroRibbonTickerProps) {
  const reactId = useId();
  const pathId = `hero-ribbon-path-${reactId.replace(/:/g, '')}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const measureTextRef = useRef<SVGTextElement | null>(null);
  const textPathRef = useRef<SVGTextPathElement | null>(null);

  const unitText = useMemo(() => {
    const cleanItems = items.length > 0 ? items : DEFAULT_ITEMS;
    return `${cleanItems.join(separator)}${separator}`;
  }, [items, separator]);

  const repeatedText = useMemo(() => {
    return Array.from({ length: 8 }, () => unitText).join('');
  }, [unitText]);

  useEffect(() => {
    const textPathEl = textPathRef.current;
    const measureEl = measureTextRef.current;
    if (!textPathEl || !measureEl) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let unitLength = 1400;
    try {
      const measured = measureEl.getComputedTextLength();
      if (Number.isFinite(measured) && measured > 0) {
        unitLength = measured;
      }
    } catch {
      unitLength = 1400;
    }

    let offset = direction === 'right' ? -unitLength : 0;
    textPathEl.setAttribute('startOffset', `${offset}px`);

    if (prefersReducedMotion || speed <= 0) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let isVisible = true;

    const tick = (now: number) => {
      if (!isVisible || document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (direction === 'right') {
        offset += speed * dt;
        if (offset >= 0) {
          offset -= unitLength;
        }
      } else {
        offset -= speed * dt;
        if (offset <= -unitLength) {
          offset += unitLength;
        }
      }

      textPathEl.setAttribute('startOffset', `${offset.toFixed(2)}px`);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === 0 && isVisible && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const containerEl = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (containerEl && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
          if (isVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { rootMargin: '100px 0px' }
      );
      observer.observe(containerEl);
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    startLoop();
    return () => {
      stopLoop();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [unitText, speed, direction]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none w-full overflow-hidden select-none ${className}`}
      style={{
        aspectRatio: '3300 / 920',
        contain: 'strict',
        overflowAnchor: 'none',
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="-200 220 3300 920"
        preserveAspectRatio="xMidYMid slice"
        className="block w-full h-full"
        style={{ overflowAnchor: 'none' }}
      >
        <defs>
          <path id={pathId} ref={pathRef} d={PATH} fill="none" />
        </defs>

        {/* Curved ribbon band */}
        <path
          d={PATH}
          fill="none"
          stroke={bandColor}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Hidden single-unit text for exact length measurement */}
        <text
          ref={measureTextRef}
          x={0}
          y={0}
          visibility="hidden"
          opacity={0}
          style={{
            fontFamily: 'var(--font-bayon), sans-serif',
            fontSize: `${fontSize}px`,
            letterSpacing: `${letterSpacing}px`,
          }}
        >
          {unitText}
        </text>

        {/* Animated curved text */}
        <text
          fill={textColor}
          dy={baselineShift}
          style={{
            fontFamily: 'var(--font-bayon), sans-serif',
            fontSize: `${fontSize}px`,
            letterSpacing: `${letterSpacing}px`,
          }}
        >
          <textPath ref={textPathRef} href={`#${pathId}`} startOffset="0px">
            {repeatedText}
          </textPath>
        </text>
      </svg>
    </div>
  );
}

export default HeroRibbonTicker;
