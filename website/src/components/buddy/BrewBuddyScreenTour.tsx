'use client';

import React, { useEffect, useState } from 'react';
import type { BuddyRecommendation } from '@/lib/buddySalesEngine';
import { playBuddySfx, speakBuddyLine } from '@/lib/buddyVoice';
import { BrewBuddySvg, type BuddyEmote } from './BrewBuddySvg';

interface BrewBuddyScreenTourProps {
  items: BuddyRecommendation[];
  buddyCount: number;
  active: boolean;
  onComplete: () => void;
}

interface CardTarget {
  top: number;
  left: number;
  width: number;
  height: number;
  item: BuddyRecommendation;
  stepIndex: number;
}

const HIGHLIGHT_DURATION_MS = 3000;
const TOUR_EMOTES: BuddyEmote[] = ['barista', 'excited', 'whisper', 'barista'];

export function BrewBuddyScreenTour({
  items,
  buddyCount,
  active,
  onComplete,
}: BrewBuddyScreenTourProps) {
  const [target, setTarget] = useState<CardTarget | null>(null);

  useEffect(() => {
    if (!active || items.length === 0) {
      setTarget(null);
      return;
    }

    let cancelled = false;
    let activeCardEl: HTMLElement | null = null;
    const timers: number[] = [];

    const clearHighlight = () => {
      if (activeCardEl) {
        activeCardEl.classList.remove('brew-buddy-card-highlight');
        activeCardEl = null;
      }
    };

    const syncRect = (el: HTMLElement, item: BuddyRecommendation, stepIndex: number) => {
      if (cancelled) return;
      const rect = el.getBoundingClientRect();
      setTarget({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        item,
        stepIndex,
      });
    };

    const runStep = (idx: number) => {
      if (cancelled) return;
      clearHighlight();

      if (idx >= items.length) {
        setTarget(null);
        onComplete();
        return;
      }

      const item = items[idx];
      const el = document.querySelector<HTMLElement>(
        `[data-buddy-product-id="${item.product.id}"]`
      );

      if (!el) {
        // Card not on current page — skip cleanly
        runStep(idx + 1);
        return;
      }

      activeCardEl = el;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('brew-buddy-card-highlight');
      playBuddySfx('chime');
      speakBuddyLine(`Check out ${item.product.name}!`);

      // Update rect immediately and again after smooth scroll settles
      syncRect(el, item, idx);
      const settleTimer = window.setTimeout(() => syncRect(el, item, idx), 420);
      timers.push(settleTimer);

      const nextTimer = window.setTimeout(() => {
        runStep(idx + 1);
      }, HIGHLIGHT_DURATION_MS);
      timers.push(nextTimer);
    };

    runStep(0);

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      clearHighlight();
      setTarget(null);
    };
  }, [active, items, onComplete]);

  if (!active || !target) return null;

  const visibleBuddies = Math.min(Math.max(buddyCount, 1), 4);
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  // Position the squad of buddies right above (or below if near top navbar) the highlighted card
  const placeAbove = target.top > 165;
  const squadTop = placeAbove
    ? Math.max(76, target.top - 78)
    : Math.min(vh - 96, target.top + target.height + 10);
  const squadLeft = Math.min(
    Math.max(12, target.left + target.width / 2 - (visibleBuddies * 56) / 2),
    Math.max(12, vw - visibleBuddies * 56 - 24)
  );

  return (
    <div
      className="fixed inset-0 z-[45] pointer-events-none"
      aria-live="polite"
    >
      {/* Squad of Mini Buddies pointing at the highlighted menu card */}
      <div
        style={{
          top: `${squadTop}px`,
          left: `${squadLeft}px`,
          transition: 'top 420ms cubic-bezier(0.22, 1, 0.36, 1), left 420ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="absolute flex flex-col items-center"
      >
        {/* Callout Pill */}
        <div className="mb-1 rounded-full border-2 border-darkBrown bg-white px-3 py-1 shadow-lg">
          <span className="font-body text-xs font-semibold text-darkBrown whitespace-nowrap">
            #{target.stepIndex + 1} Pick: {target.item.product.name} · Rs. {target.item.variant.price} 👇
          </span>
        </div>

        {/* Running / Pointing Buddies */}
        <div className="flex items-end justify-center -space-x-2">
          {Array.from({ length: visibleBuddies }).map((_, idx) => (
            <div
              key={idx}
              style={{ animationDelay: `${idx * 80}ms` }}
              className="h-14 w-14 brew-buddy-point"
            >
              <BrewBuddySvg
                emote={TOUR_EMOTES[idx % TOUR_EMOTES.length]}
                isActive
                className="h-full w-full"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

