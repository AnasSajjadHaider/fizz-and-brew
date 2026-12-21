'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useCartUI } from '@/context/CartUIContext';

export function OffersCarousel() {
  const { publicConfig } = useCartUI();
  const slides = (publicConfig?.carouselSlides ?? []).filter((s) => s.isActive);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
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
  const hasImage = Boolean(current.imageUrl && !failedImages[current.id]);

  return (
    <div
      className="mx-auto max-w-content px-5 tablet:px-[30px] mb-6"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative overflow-hidden rounded-card border border-primary/30 bg-darkBrown text-textOnDark shadow-[0_14px_34px_-12px_rgba(20,9,3,0.45)] touch-pan-y">
        <div className="grid grid-cols-1 tablet:grid-cols-12 items-stretch min-h-[190px] tablet:min-h-[230px]">
          {/* Text / Offer Content */}
          <div
            className={`p-5 tablet:p-8 flex flex-col justify-center space-y-2.5 ${
              hasImage ? 'tablet:col-span-7' : 'tablet:col-span-12'
            }`}
          >
            <div className="inline-flex w-fit items-center gap-1.5 rounded-pill border border-primary/35 bg-deepBrown/70 px-3 py-1 font-label text-xs uppercase tracking-widest text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Special Offer</span>
            </div>

            <h3 className="font-heading text-xl tablet:text-3xl uppercase leading-tight text-textOnDark">
              {current.title}
            </h3>

            {current.subtitle && (
              <p className="font-body text-sm tablet:text-base text-textOnDark/85 max-w-xl leading-relaxed">
                {current.subtitle}
              </p>
            )}

            {current.linkUrl && (
              <div className="pt-1">
                {isExternalLink ? (
                  <a
                    href={current.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-5 font-label text-sm uppercase tracking-wider text-darkBrown transition-colors hover:bg-textOnDark"
                  >
                    Explore Offer
                  </a>
                ) : (
                  <Link
                    href={current.linkUrl}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-5 font-label text-sm uppercase tracking-wider text-darkBrown transition-colors hover:bg-textOnDark"
                  >
                    Explore Offer
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Slide Image */}
          {hasImage && (
            <div className="relative h-44 tablet:h-auto tablet:col-span-5 bg-deepBrown overflow-hidden border-t tablet:border-t-0 tablet:border-l border-primary/20">
              <img
                src={current.imageUrl!}
                alt={current.title}
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [current.id]: true }))
                }
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>

        {/* Navigation Controls (only when > 1 slide) */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous offer"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-textOnDark/25 bg-deepBrown/75 text-textOnDark backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next offer"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-textOnDark/25 bg-deepBrown/75 text-textOnDark backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="flex items-center justify-center gap-1.5 pb-3 pt-1 bg-deepBrown/40">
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
                    className={`block h-2 rounded-pill transition-all ${
                      idx === activeIndex ? 'w-6 bg-primary' : 'w-2 bg-textOnDark/35'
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
