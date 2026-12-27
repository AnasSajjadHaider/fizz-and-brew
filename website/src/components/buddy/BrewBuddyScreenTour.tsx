'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { BuddyRecommendation } from '@/lib/buddySalesEngine';
import { playBuddySfx, speakBuddyLine } from '@/lib/buddyVoice';
import { BrewBuddySvg, type BuddyCharacter, type BuddyEmote } from './BrewBuddySvg';

interface BrewBuddyScreenTourProps {
  items: BuddyRecommendation[];
  buddyCount: number;
  active: boolean;
  character?: BuddyCharacter;
  onComplete: () => void;
}

interface AnchoredCard {
  productId: string;
  top: number;
  left: number;
  width: number;
  height: number;
  item: BuddyRecommendation;
  stepIndex: number;
  isActiveStep: boolean;
}

const HIGHLIGHT_DURATION_MS = 3000;
const TOUR_EMOTES: BuddyEmote[] = ['barista', 'excited', 'whisper', 'barista'];

export function BrewBuddyScreenTour({
  items,
  buddyCount,
  active,
  character = 'classic',
  onComplete,
}: BrewBuddyScreenTourProps) {
  const [activeStep, setActiveStep] = useState<number>(0);
  const [anchoredCards, setAnchoredCards] = useState<AnchoredCard[]>([]);

  const syncAllRects = useCallback(
    (currentStep: number) => {
      const next: AnchoredCard[] = [];
      items.forEach((item, idx) => {
        const el = document.querySelector<HTMLElement>(
          `[data-buddy-product-id="${item.product.id}"]`
        );
        if (!el) return;
        const rect = el.getBoundingClientRect();
        next.push({
          productId: item.product.id,
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          item,
          stepIndex: idx,
          isActiveStep: idx === currentStep,
        });
      });
      setAnchoredCards(next);
    },
    [items]
  );

  useEffect(() => {
    if (!active || items.length === 0) {
      setAnchoredCards([]);
      setActiveStep(0);
      return;
    }

    let cancelled = false;
    const highlightedEls = new Set<HTMLElement>();
    const timers: number[] = [];
    let rafId: number | null = null;
    let currentStepRef = 0;

    const clearAllHighlights = () => {
      highlightedEls.forEach((el) => el.classList.remove('brew-buddy-card-highlight'));
      highlightedEls.clear();
    };

    const scheduleSync = () => {
      if (cancelled || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (!cancelled) syncAllRects(currentStepRef);
      });
    };

    // Highlight all suggested cards present in the DOM
    items.forEach((item) => {
      const el = document.querySelector<HTMLElement>(
        `[data-buddy-product-id="${item.product.id}"]`
      );
      if (el) {
        el.classList.add('brew-buddy-card-highlight');
        highlightedEls.add(el);
      }
    });

    window.addEventListener('scroll', scheduleSync, { passive: true, capture: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    const runStep = (idx: number) => {
      if (cancelled) return;

      if (idx >= items.length) {
        clearAllHighlights();
        setAnchoredCards([]);
        onComplete();
        return;
      }

      const item = items[idx];
      const el = document.querySelector<HTMLElement>(
        `[data-buddy-product-id="${item.product.id}"]`
      );

      if (!el) {
        runStep(idx + 1);
        return;
      }

      currentStepRef = idx;
      setActiveStep(idx);
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      playBuddySfx('chime');
      speakBuddyLine(`Check out ${item.product.name}!`);

      syncAllRects(idx);
      const settleTimer = window.setTimeout(() => syncAllRects(idx), 420);
      timers.push(settleTimer);

      const nextTimer = window.setTimeout(() => {
        runStep(idx + 1);
      }, HIGHLIGHT_DURATION_MS);
      timers.push(nextTimer);
    };

    runStep(0);

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('scroll', scheduleSync, { capture: true });
      window.removeEventListener('resize', scheduleSync);
      clearAllHighlights();
      setAnchoredCards([]);
    };
  }, [active, items, onComplete, syncAllRects]);

  if (!active || anchoredCards.length === 0) return null;

  const visibleBuddies = Math.min(Math.max(buddyCount, 1), 4);
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  return (
    <div
      className="fixed inset-0 z-[45] pointer-events-none"
      aria-live="polite"
      data-active-step={activeStep}
    >
      {anchoredCards.map((card) => {
        // Hide if scrolled completely off-screen
        if (card.top + card.height < 68 || card.top > vh) return null;

        if (card.isActiveStep) {
          const placeAbove = card.top > 165;
          const squadTop = placeAbove
            ? Math.max(74, card.top - 82)
            : Math.min(vh - 104, card.top + card.height + 10);
          const squadWidth = Math.max(visibleBuddies * 52, 180);
          const squadLeft = Math.min(
            Math.max(12, card.left + card.width / 2 - squadWidth / 2),
            Math.max(12, vw - squadWidth - 16)
          );

          return (
            <div
              key={card.productId}
              style={{
                top: `${squadTop}px`,
                left: `${squadLeft}px`,
                transition:
                  'top 240ms cubic-bezier(0.22, 1, 0.36, 1), left 240ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute flex flex-col items-center"
            >
              <div className="mb-1 rounded-full border-2 border-pink-500 bg-pink-50 px-3 py-1 shadow-[0_0_22px_-2px_rgba(236,72,153,0.6)]">
                <span className="font-body text-xs font-semibold text-pink-950 whitespace-nowrap">
                  #{card.stepIndex + 1} Pick: {card.item.product.name} · Rs. {card.item.variant.price} 👇
                </span>
              </div>

              <div className="flex items-end justify-center -space-x-2">
                {Array.from({ length: visibleBuddies }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{ animationDelay: `${idx * 80}ms` }}
                    className="h-14 w-14 brew-buddy-point"
                  >
                    <BrewBuddySvg
                      emote={TOUR_EMOTES[idx % TOUR_EMOTES.length]}
                      character={character}
                      isActive
                      className="h-full w-full"
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        }

        // Secondary suggested cards: anchor a compact mini-buddy badge directly on top-right of the card
        const badgeTop = Math.max(72, card.top - 22);
        const badgeLeft = Math.min(
          Math.max(12, card.left + card.width - 96),
          Math.max(12, vw - 108)
        );

        return (
          <div
            key={card.productId}
            style={{
              top: `${badgeTop}px`,
              left: `${badgeLeft}px`,
            }}
            className="absolute flex items-center gap-1 rounded-full border-2 border-pink-500 bg-pink-50/95 px-2 py-0.5 shadow-[0_0_16px_-2px_rgba(236,72,153,0.5)]"
          >
            <div className="h-7 w-7 shrink-0">
              <BrewBuddySvg
                emote={TOUR_EMOTES[card.stepIndex % TOUR_EMOTES.length]}
                character={character}
                isActive
                className="h-full w-full"
              />
            </div>
            <span className="font-body text-[11px] font-bold text-pink-900 whitespace-nowrap">
              #{card.stepIndex + 1} Pick
            </span>
          </div>
        );
      })}
    </div>
  );
}
