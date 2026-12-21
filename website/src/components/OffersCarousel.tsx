'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCartUI } from '@/context/CartUIContext';

export function OffersCarousel() {
  const { publicConfig } = useCartUI();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const slides = (publicConfig?.carouselSlides ?? []).filter(
    (s) => s.isActive && Boolean(s.imageUrl) && !failedImages[s.id]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [slides.length, isPaused]);

  if (slides.length === 0) return null;

  const current = slides[activeIndex] ?? slides[0];
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || slides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) goNext();
    else goPrev();
  };

  const isExternalLink = Boolean(current.linkUrl && /^https?:\/\//i.test(current.linkUrl));

  const imageElement = (
    <div className="relative w-full aspect-[16/9] max-h-[540px] bg-deepBrown overflow-hidden">
      <img
        src={current.imageUrl!}
        alt={current.title || 'Offer banner'}
        onError={() =>
          setFailedImages((prev) => ({ ...prev, [current.id]: true }))
        }
        className="h-full w-full object-cover"
      />
    </div>
  );

  return (
    <div
      className="mx-auto max-w-content px-5 tablet:px-[30px] mb-6"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative overflow-hidden rounded-card border border-primary/30 bg-deepBrown shadow-[0_14px_34px_-12px_rgba(20,9,3,0.45)] touch-pan-y">
        {current.linkUrl ? (
          isExternalLink ? (
            <a
              href={current.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              {imageElement}
            </a>
          ) : (
            <Link href={current.linkUrl} className="block">
              {imageElement}
            </Link>
          )
        ) : (
          imageElement
        )}

        {/* Navigation Controls (only when > 1 slide) */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous offer"
              className="absolute left-2.5 tablet:left-4 top-1/2 -translate-y-1/2 inline-flex min-h-[40px] min-w-[40px] tablet:min-h-[44px] tablet:min-w-[44px] items-center justify-center rounded-pill border border-textOnDark/25 bg-deepBrown/70 text-textOnDark backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next offer"
              className="absolute right-2.5 tablet:right-4 top-1/2 -translate-y-1/2 inline-flex min-h-[40px] min-w-[40px] tablet:min-h-[44px] tablet:min-w-[44px] items-center justify-center rounded-pill border border-textOnDark/25 bg-deepBrown/70 text-textOnDark backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5 pointer-events-auto">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View offer ${idx + 1}`}
                  aria-current={idx === activeIndex}
                  className="inline-flex min-h-[28px] items-center justify-center px-1"
                >
                  <span
                    className={`block h-2 rounded-pill transition-all shadow ${
                      idx === activeIndex ? 'w-6 bg-primary' : 'w-2 bg-textOnDark/45'
                    }`}
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
