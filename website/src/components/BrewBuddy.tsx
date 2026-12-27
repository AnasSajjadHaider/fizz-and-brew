'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Flame,
  Package,
  Phone,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref, formatWhatsAppHref } from '@/lib/format';
import {
  DEFAULT_BUDDY_SALES_CONFIG,
  type BuddyMood,
} from '@/lib/buddySalesConfig';
import {
  buildGroupPlan,
  getCartUpsellSuggestion,
  getMoodRecommendations,
  getMostDemandingSuggestions,
  getSpotlightSuggestion,
  getSurpriseSuggestion,
  getTimeAwareSuggestion,
  recordBuddyConversion,
  type BuddyGroupPlan,
  type BuddyRecommendation,
} from '@/lib/buddySalesEngine';
import {
  isBuddyMuted,
  playBuddySfx,
  setBuddyMuted,
  speakBuddyLine,
  stopBuddySpeech,
} from '@/lib/buddyVoice';
import { BrewBuddySvg, type BuddyEmote } from '@/components/buddy/BrewBuddySvg';
import { BrewBuddyHuddle } from '@/components/buddy/BrewBuddyHuddle';
import { BrewBuddyScreenTour } from '@/components/buddy/BrewBuddyScreenTour';

type BuddyTab = 'foryou' | 'trending' | 'combos';

const POPOVER_WIDTH = 368;
const POPOVER_MAX_HEIGHT = 510;
const BUBBLE_WIDTH = 276;

const AMBIENT_BUBBLES: Array<{ text: string; tab: BuddyTab }> = [
  { text: 'HEY SUPP...??', tab: 'foryou' },
  { text: "i'm your waiter!", tab: 'foryou' },
  { text: 'Oyeeeee.....!!!!', tab: 'foryou' },
  { text: 'i can save you money', tab: 'combos' },
  { text: 'find cheaper options?', tab: 'combos' },
  { text: 'just tell me your order', tab: 'foryou' },
  { text: "confused? i'll pick!", tab: 'foryou' },
  { text: 'how many people?', tab: 'foryou' },
  { text: "see what's trending", tab: 'trending' },
  { text: "don't overpay — combo!", tab: 'combos' },
  { text: 'wanna split the bill?', tab: 'foryou' },
  { text: 'best value picks here', tab: 'combos' },
];

const MOOD_OPTIONS: Array<{ id: BuddyMood; label: string }> = [
  { id: 'coffee', label: 'Coffee' },
  { id: 'fizz', label: 'Fizz' },
  { id: 'sweet', label: 'Sweet' },
  { id: 'savory', label: 'Savory' },
];

function getMascotSize(viewportWidth: number): number {
  return viewportWidth < 640 ? 72 : 108;
}

export function BrewBuddy() {
  const { publicConfig, menuCategories, openCart } = useCartUI();
  const { items: cartItems, itemCount, subtotal, addItem } = useCart();

  const cafePhone = publicConfig?.cafePhone || '+92 311 0044032';
  const phoneHref = formatPhoneHref(cafePhone) || 'tel:+923110044032';
  const whatsappHref = formatWhatsAppHref(cafePhone) || 'https://wa.me/923110044032';

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<BuddyTab>('foryou');
  const [emote, setEmote] = useState<BuddyEmote>('idle');
  const [isMuted, setIsMuted] = useState(false);

  const [selectedPeople, setSelectedPeople] = useState<number | null>(null);
  const [isHuddling, setIsHuddling] = useState(false);
  const [isTouring, setIsTouring] = useState(false);
  const [groupPlan, setGroupPlan] = useState<BuddyGroupPlan | null>(null);
  const [selectedMood, setSelectedMood] = useState<BuddyMood | null>(null);
  const [surpriseRec, setSurpriseRec] = useState<BuddyRecommendation | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);
  const [spotlightSeed, setSpotlightSeed] = useState(0);
  const [demandingSeed, setDemandingSeed] = useState(0);
  const [groupSeed, setGroupSeed] = useState(0);
  const [comboSeeds, setComboSeeds] = useState<Record<number, number>>({});

  const [proactiveBubble, setProactiveBubble] = useState<{
    title: string;
    message: string;
    rec: BuddyRecommendation | null;
  } | null>(null);
  const [ambientIndex, setAmbientIndex] = useState(0);

  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1200, h: 800 });
  const [isDragging, setIsDragging] = useState(false);
  const [isDashing, setIsDashing] = useState(false);
  const [smokeOrigin, setSmokeOrigin] = useState<{ x: number; y: number; key: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const huddleTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const dashTimerRef = useRef<number | null>(null);
  const prevItemCountRef = useRef<number>(itemCount);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    setIsMuted(isBuddyMuted());
    return () => {
      stopBuddySpeech();
      if (huddleTimerRef.current) window.clearTimeout(huddleTimerRef.current);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      if (dashTimerRef.current) window.clearTimeout(dashTimerRef.current);
    };
  }, []);

  const clampPos = useCallback((x: number, y: number, w: number, h: number) => {
    const size = getMascotSize(w);
    const minX = 8;
    const maxX = Math.max(minX, w - size - 8);
    const minY = 76; // Stay below fixed 68px Navbar
    const maxY = Math.max(minY, h - size - 12);
    return {
      x: Math.min(Math.max(x, minX), maxX),
      y: Math.min(Math.max(y, minY), maxY),
    };
  }, []);

  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport({ w, h });
      const size = getMascotSize(w);
      setPos((prev) => {
        if (!prev) {
          const bottomOffset = w < 640 ? 88 : 24;
          const rightOffset = w < 640 ? 12 : 24;
          return clampPos(w - size - rightOffset, h - size - bottomOffset, w, h);
        }
        return clampPos(prev.x, prev.y, w, h);
      });
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, [clampPos]);

  useEffect(() => {
    if (!isOpen) {
      if (!isTouring) stopBuddySpeech();
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, isTouring]);

  const remoteBuddy = publicConfig?.buddyConfig ?? null;
  const effectiveSalesConfig = useMemo(
    () => ({
      ...DEFAULT_BUDDY_SALES_CONFIG,
      upsellThresholdRs:
        remoteBuddy?.upsellThresholdRs ?? DEFAULT_BUDDY_SALES_CONFIG.upsellThresholdRs,
    }),
    [remoteBuddy?.upsellThresholdRs]
  );
  const spotlightIds = useMemo(
    () => remoteBuddy?.spotlightProductIds ?? [],
    [remoteBuddy?.spotlightProductIds]
  );
  const demandingIds = useMemo(
    () => remoteBuddy?.mostDemandingProductIds ?? [],
    [remoteBuddy?.mostDemandingProductIds]
  );

  const timeSuggestion = useMemo(
    () => getTimeAwareSuggestion(menuCategories, undefined, effectiveSalesConfig),
    [menuCategories, effectiveSalesConfig]
  );

  const spotlightRec = useMemo(
    () =>
      getSpotlightSuggestion(
        menuCategories,
        effectiveSalesConfig,
        spotlightSeed,
        spotlightIds
      ),
    [menuCategories, effectiveSalesConfig, spotlightSeed, spotlightIds]
  );

  const demandingRecs = useMemo(
    () =>
      getMostDemandingSuggestions(
        menuCategories,
        effectiveSalesConfig,
        3,
        demandingSeed,
        demandingIds
      ),
    [menuCategories, effectiveSalesConfig, demandingSeed, demandingIds]
  );

  const moodRecs = useMemo(
    () => (selectedMood ? getMoodRecommendations(menuCategories, selectedMood, 2) : []),
    [menuCategories, selectedMood]
  );

  const comboPlans = useMemo(
    () =>
      [1, 2, 4]
        .map((n) => buildGroupPlan(menuCategories, n, DEFAULT_BUDDY_SALES_CONFIG, comboSeeds[n] ?? 0))
        .filter((plan): plan is BuddyGroupPlan => plan !== null),
    [menuCategories, comboSeeds]
  );

  // React to new cart additions with an upsell suggestion
  useEffect(() => {
    if (itemCount > prevItemCountRef.current && menuCategories.length > 0) {
      const upsell = getCartUpsellSuggestion(menuCategories, cartItems, subtotal);
      setEmote('excited');
      playBuddySfx('celebrate');
      if (upsell && !isOpen) {
        setProactiveBubble({
          title: upsell.badge,
          message: upsell.pitch,
          rec: upsell,
        });
      }
    }
    prevItemCountRef.current = itemCount;
  }, [itemCount, cartItems, subtotal, menuCategories, isOpen]);

  // Auto-dash to a new spot every 10s with whoosh SFX + smoke puffs when closed
  useEffect(() => {
    if (isOpen || isDragging || isTouring || !pos) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const size = getMascotSize(viewport.w);
      const minX = 16;
      const maxX = Math.max(minX + 1, viewport.w - size - 16);
      const minY = 84;
      const maxY = Math.max(minY + 1, viewport.h - size - 24);

      setPos((prev) => {
        if (!prev) return prev;
        let nextX = prev.x;
        let nextY = prev.y;
        for (let attempt = 0; attempt < 5; attempt++) {
          nextX = minX + Math.random() * (maxX - minX);
          nextY = minY + Math.random() * (maxY - minY);
          if (Math.hypot(nextX - prev.x, nextY - prev.y) >= 120) break;
        }
        const clamped = clampPos(nextX, nextY, viewport.w, viewport.h);
        setSmokeOrigin({ x: prev.x + size / 2, y: prev.y + size / 2, key: Date.now() });
        setIsDashing(true);
        playBuddySfx('whoosh');
        if (dashTimerRef.current) window.clearTimeout(dashTimerRef.current);
        dashTimerRef.current = window.setTimeout(() => {
          setIsDashing(false);
          setSmokeOrigin(null);
        }, 560);
        return clamped;
      });
    }, 10000);

    return () => window.clearInterval(interval);
  }, [isOpen, isDragging, isTouring, pos !== null, viewport.w, viewport.h, clampPos]);

  // Rotate 2-3 word Gen-Z comic speech bubble above Buddy when closed
  useEffect(() => {
    if (isOpen || proactiveBubble) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setAmbientIndex((prev) => (prev + 1) % AMBIENT_BUBBLES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [isOpen, proactiveBubble]);

  // 18s idle nudge when cart is empty and popover is closed
  useEffect(() => {
    if (isOpen || itemCount > 0 || menuCategories.length === 0) return;
    const timer = window.setTimeout(() => {
      const rec = spotlightRec ?? timeSuggestion;
      setEmote('pleading');
      playBuddySfx('pop');
      setProactiveBubble({
        title: 'I have a suggestion!',
        message: rec
          ? `Still deciding? Try our ${rec.product.name} — Rs. ${rec.variant.price}!`
          : 'Still deciding? Tell me how many people and I will pick for you!',
        rec,
      });
    }, 18000);
    return () => window.clearTimeout(timer);
  }, [isOpen, itemCount, menuCategories.length, spotlightRec, timeSuggestion]);

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    setBuddyMuted(next);
    if (!next) {
      playBuddySfx('pop');
      speakBuddyLine('Voice enabled! How can I help you order?');
    }
  };

  const handleAddRecommendation = useCallback(
    (rec: BuddyRecommendation) => {
      addItem({
        productId: rec.product.id,
        productName: rec.product.name,
        imageUrl: rec.product.imageUrl,
        productVariantId: rec.variant.id,
        variantName: rec.variant.name,
        unitPrice: rec.variant.price,
        quantity: 1,
        modifiers: [],
        addedViaBuddy: true,
      });
      recordBuddyConversion(rec.variant.price);
      setEmote('excited');
      playBuddySfx('celebrate');
      speakBuddyLine(`Added ${rec.product.name}! Great choice!`);
      setAddedFeedback(`Added ${rec.product.name} to cart!`);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => {
        setAddedFeedback(null);
        setEmote('idle');
      }, 2400);
    },
    [addItem]
  );

  const handleAddGroupPlan = useCallback(
    (plan: BuddyGroupPlan) => {
      for (const item of plan.items) {
        addItem({
          productId: item.product.id,
          productName: item.product.name,
          imageUrl: item.product.imageUrl,
          productVariantId: item.variant.id,
          variantName: item.variant.name,
          unitPrice: item.variant.price,
          quantity: 1,
          modifiers: [],
          addedViaBuddy: true,
        });
        recordBuddyConversion(item.variant.price);
      }
      setEmote('excited');
      playBuddySfx('celebrate');
      speakBuddyLine(`${plan.title} added to your cart!`);
      setAddedFeedback(`${plan.title} added (${plan.items.length} items)!`);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => {
        setAddedFeedback(null);
        setEmote('idle');
      }, 2600);
    },
    [addItem]
  );

  const handleSelectPeople = (count: number) => {
    setSelectedPeople(count);
    setSelectedMood(null);
    setSurpriseRec(null);

    if (huddleTimerRef.current) window.clearTimeout(huddleTimerRef.current);

    if (count >= 2) {
      setIsHuddling(true);
      setIsTouring(false);
      setGroupPlan(null);
      setEmote('thinking');
      playBuddySfx('huddle');
      speakBuddyLine(`Hold on! Calling ${count} buddies to show you our picks!`);
      huddleTimerRef.current = window.setTimeout(() => {
        const plan = buildGroupPlan(menuCategories, count, DEFAULT_BUDDY_SALES_CONFIG);
        setIsHuddling(false);
        setGroupPlan(plan);
        if (plan && plan.items.length > 0) {
          setIsOpen(false);
          setIsTouring(true);
        } else {
          setEmote('barista');
          playBuddySfx('chime');
        }
      }, 1100);
    } else {
      const plan = buildGroupPlan(menuCategories, 1, DEFAULT_BUDDY_SALES_CONFIG);
      setIsHuddling(false);
      setGroupPlan(plan);
      if (plan && plan.items.length > 0) {
        setIsOpen(false);
        setIsTouring(true);
      } else {
        setEmote('barista');
        playBuddySfx('chime');
        if (plan) speakBuddyLine(plan.pitch);
      }
    }
  };

  const handleTourComplete = useCallback(() => {
    setIsTouring(false);
    setIsOpen(true);
    setEmote('excited');
    playBuddySfx('celebrate');
    if (groupPlan) {
      speakBuddyLine(groupPlan.pitch);
    }
  }, [groupPlan]);

  const handleSelectMood = (mood: BuddyMood) => {
    setSelectedMood(mood);
    setSelectedPeople(null);
    setGroupPlan(null);
    setSurpriseRec(null);
    setEmote('whisper');
    playBuddySfx('pop');
    speakBuddyLine(`Ooh, ${mood} mood! Check these out.`);
  };

  const handleSurpriseMe = () => {
    setSelectedPeople(null);
    setGroupPlan(null);
    setSelectedMood(null);
    setEmote('thinking');
    playBuddySfx('pop');
    const rec = getSurpriseSuggestion(menuCategories, Date.now());
    setSurpriseRec(rec);
    if (rec) {
      setEmote('whisper');
      speakBuddyLine(`I have a suggestion! Try ${rec.product.name}.`);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) >= 6) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      setPos(clampPos(drag.origX + dx, drag.origY + dy, viewport.w, viewport.h));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDragged = drag.moved;
    dragStateRef.current = null;
    setIsDragging(false);

    if (!wasDragged) {
      setIsOpen((prev) => {
        const next = !prev;
        if (next) {
          setProactiveBubble(null);
          setEmote('barista');
          playBuddySfx('pop');
          const greeting = timeSuggestion?.pitch ?? 'Welcome to Fizz and Brew! How many people today?';
          speakBuddyLine(greeting);
        } else {
          setEmote('idle');
        }
        return next;
      });
    }
  };

  if (remoteBuddy?.enabled === false) return null;
  if (!pos) return null;

  const isMobile = viewport.w < 640;
  const size = getMascotSize(viewport.w);
  const effectivePopoverWidth = Math.min(POPOVER_WIDTH, viewport.w - 24);
  const availableAbove = Math.max(220, pos.y - 80);
  const availableBelow = Math.max(220, viewport.h - (pos.y + size) - 16);
  const openAbove = pos.y > viewport.h / 2 || availableAbove >= availableBelow;
  const effectivePopoverMaxHeight = Math.min(
    POPOVER_MAX_HEIGHT,
    openAbove ? availableAbove : availableBelow
  );
  const popoverLeft = Math.min(
    Math.max(12 - pos.x, size - effectivePopoverWidth),
    viewport.w - 12 - effectivePopoverWidth - pos.x
  );
  const popoverStyle: React.CSSProperties = isMobile
    ? {}
    : {
        width: `${effectivePopoverWidth}px`,
        maxHeight: `${effectivePopoverMaxHeight}px`,
        left: `${popoverLeft}px`,
        ...(openAbove ? { bottom: `${size + 8}px` } : { top: `${size + 8}px` }),
      };

  const effectiveBubbleWidth = Math.min(isMobile ? 236 : BUBBLE_WIDTH, viewport.w - 24);
  const bubbleLeft = Math.min(
    Math.max(12 - pos.x, size - effectiveBubbleWidth),
    viewport.w - 12 - effectiveBubbleWidth - pos.x
  );

  return (
    <>
      <BrewBuddyScreenTour
        items={groupPlan?.items ?? []}
        buddyCount={selectedPeople ?? 1}
        active={isTouring}
        onComplete={handleTourComplete}
      />
      {/* Smoke Puffs left behind when Buddy dashes */}
      {smokeOrigin && (
        <div
          key={smokeOrigin.key}
          style={{ left: `${smokeOrigin.x}px`, top: `${smokeOrigin.y}px` }}
          className="fixed z-[34] pointer-events-none"
          aria-hidden="true"
        >
          {[
            { dx: '-28px', dy: '-18px', size: 'h-7 w-7', delay: '0ms' },
            { dx: '22px', dy: '-24px', size: 'h-6 w-6', delay: '50ms' },
            { dx: '-18px', dy: '18px', size: 'h-8 w-8', delay: '90ms' },
            { dx: '26px', dy: '14px', size: 'h-5 w-5', delay: '120ms' },
          ].map((puff, i) => (
            <span
              key={i}
              style={
                {
                  '--smoke-dx': puff.dx,
                  '--smoke-dy': puff.dy,
                  animationDelay: puff.delay,
                } as React.CSSProperties
              }
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-warmWhite/90 border border-darkBrown/20 shadow-sm brew-buddy-smoke ${puff.size}`}
            />
          ))}
        </div>
      )}
      <div
        ref={containerRef}
        style={
          isMobile && isOpen
            ? undefined
            : {
                transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
                transition: isDashing
                  ? 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : undefined,
              }
        }
        className={
          isMobile && isOpen
            ? 'fixed inset-0 z-[40] select-none'
            : 'fixed left-0 top-0 z-[35] select-none'
        }
      >
      {/* Mobile Backdrop Scrim when Open */}
      {isMobile && isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-darkBrown/35 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      )}
      {/* Gen-Z Comic Speech Bubble above Buddy when Closed */}
      {!isOpen && !proactiveBubble && !isDragging && (
        <button
          type="button"
          onClick={() => {
            const current = AMBIENT_BUBBLES[ambientIndex];
            setActiveTab(current.tab);
            setIsOpen(true);
            setEmote(current.tab === 'trending' ? 'whisper' : 'barista');
            playBuddySfx('pop');
            speakBuddyLine(current.text.replace(/[^\w\s?$.!]/g, ''));
          }}
          style={{
            left: `${Math.min(Math.max(12 - pos.x, size / 2 - 92), viewport.w - 196 - pos.x)}px`,
            ...(openAbove ? { bottom: `${size + 8}px` } : { top: `${size + 8}px` }),
          }}
          className="absolute min-w-[148px] sm:min-w-[176px] max-w-[205px] sm:max-w-[240px] whitespace-nowrap rounded-2xl border-2 border-darkBrown bg-white px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-center shadow-[0_8px_20px_-6px_rgba(42,23,11,0.35)] text-darkBrown hover:scale-105 transition-transform cursor-pointer"
          aria-label={`Brew Buddy says: ${AMBIENT_BUBBLES[ambientIndex].text}`}
        >
          <span
            key={ambientIndex}
            className="block font-body text-xs sm:text-[13px] font-semibold text-darkBrown leading-tight"
          >
            {AMBIENT_BUBBLES[ambientIndex].text}
          </span>
          {/* Speech bubble tail */}
          <span
            aria-hidden="true"
            className={`absolute left-1/2 -translate-x-1/2 h-2.5 w-2.5 rotate-45 bg-white border-darkBrown ${
              openAbove
                ? '-bottom-[6px] border-r-2 border-b-2'
                : '-top-[6px] border-l-2 border-t-2'
            }`}
          />
        </button>
      )}

      {/* Proactive Floating Speech Bubble when Closed */}
      {!isOpen && proactiveBubble && (
        <div
          style={{
            width: `${effectiveBubbleWidth}px`,
            left: `${bubbleLeft}px`,
            ...(openAbove ? { bottom: `${size + 10}px` } : { top: `${size + 10}px` }),
          }}
          className="absolute rounded-card border border-hairline bg-white p-3.5 shadow-[0_14px_32px_-8px_rgba(42,23,11,0.35)] text-darkBrown"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-pill bg-primary/30 px-2.5 py-0.5 font-body text-xs font-semibold text-darkBrown">
              <Sparkles className="h-3.5 w-3.5" />
              {proactiveBubble.title}
            </span>
            <button
              type="button"
              onClick={() => setProactiveBubble(null)}
              aria-label="Dismiss suggestion"
              className="text-darkBrown/60 hover:text-darkBrown"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 font-body text-[13px] font-normal text-darkBrown leading-snug">
            {proactiveBubble.message}
          </p>
          {proactiveBubble.rec && (
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (proactiveBubble.rec) handleAddRecommendation(proactiveBubble.rec);
                  setProactiveBubble(null);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-pill bg-primary px-3 py-2 font-body text-xs font-semibold text-darkBrown hover:bg-textOnDark transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add · Rs. {proactiveBubble.rec.variant.price}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProactiveBubble(null);
                  setIsOpen(true);
                }}
                className="rounded-pill border border-hairline bg-warmWhite px-3 py-2 font-body text-xs font-semibold text-darkBrown hover:border-darkBrown"
              >
                More
              </button>
            </div>
          )}
        </div>
      )}

      {/* Interactive Sales Popover (Compact Bottom Sheet on Mobile, Floating Popover on Desktop) */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Brew Buddy Sales Assistant"
          style={popoverStyle}
          className={
            isMobile
              ? 'fixed inset-x-2.5 bottom-2.5 mx-auto flex max-w-[390px] max-h-[62dvh] flex-col overflow-hidden rounded-2xl border border-hairline bg-warmWhite p-2.5 shadow-[0_18px_40px_-10px_rgba(42,23,11,0.45)] text-darkBrown'
              : 'absolute flex flex-col overflow-hidden rounded-card border border-hairline bg-warmWhite p-3.5 shadow-[0_18px_40px_-10px_rgba(42,23,11,0.42)] text-darkBrown'
          }
        >
          {/* Mobile Sheet Handle */}
          {isMobile && (
            <div className="mx-auto mb-1.5 h-1 w-9 rounded-full bg-hairline shrink-0" aria-hidden="true" />
          )}

          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2 sm:pb-2.5 border-b border-hairline shrink-0">
            <div className="flex items-center gap-2">
              {isMobile ? (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white border border-hairline p-0.5 shrink-0">
                  <BrewBuddySvg emote={emote} isActive className="h-full w-full" />
                </span>
              ) : (
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-darkBrown p-1 shrink-0">
                  <img
                    src="/images/logo-mark-cream.png"
                    alt="Fizz & Brew"
                    className="h-full w-full object-contain"
                  />
                </span>
              )}
              <div>
                <p className="font-label text-sm sm:text-base uppercase tracking-wider text-darkBrown leading-none">
                  Brew Buddy
                </p>
                <p className="font-body text-[11px] sm:text-xs text-darkBrown/75 leading-tight mt-0.5">
                  Your Waiter · Order Here
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute Brew Buddy voice' : 'Mute Brew Buddy voice'}
                title={isMuted ? 'Unmute voice' : 'Mute voice'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-white text-darkBrown hover:border-darkBrown transition-colors"
              >
                {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-white text-darkBrown hover:border-darkBrown transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Sales Mode Tabs */}
          <div className="mt-2 sm:mt-2.5 grid grid-cols-3 gap-1 rounded-pill bg-white p-0.5 sm:p-1 border border-hairline shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('foryou')}
              className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-pill py-1 sm:py-1.5 font-body text-[11px] sm:text-xs font-semibold transition-colors ${
                activeTab === 'foryou'
                  ? 'bg-darkBrown text-warmWhite'
                  : 'text-darkBrown/80 hover:text-darkBrown'
              }`}
            >
              <Users className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>For You</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('trending');
                setEmote('whisper');
                playBuddySfx('pop');
              }}
              className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-pill py-1 sm:py-1.5 font-body text-[11px] sm:text-xs font-semibold transition-colors ${
                activeTab === 'trending'
                  ? 'bg-darkBrown text-warmWhite'
                  : 'text-darkBrown/80 hover:text-darkBrown'
              }`}
            >
              <Flame className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>Trending</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('combos');
                setEmote('barista');
                playBuddySfx('pop');
              }}
              className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-pill py-1 sm:py-1.5 font-body text-[11px] sm:text-xs font-semibold transition-colors ${
                activeTab === 'combos'
                  ? 'bg-darkBrown text-warmWhite'
                  : 'text-darkBrown/80 hover:text-darkBrown'
              }`}
            >
              <Package className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>Combos</span>
            </button>
          </div>

          {/* Added Feedback Banner */}
          {addedFeedback && (
            <div className="mt-2 flex items-center justify-between rounded-faq bg-[#E6F4EA] border border-[#1E7E45]/30 px-2.5 py-1.5 text-xs font-medium text-[#14532D] shrink-0">
              <span className="truncate">{addedFeedback}</span>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  openCart();
                }}
                className="ml-2 shrink-0 underline font-semibold"
              >
                Cart ({itemCount})
              </button>
            </div>
          )}

          {/* Scrollable Body */}
          <div className="mt-2 sm:mt-2.5 flex-1 overflow-y-auto pr-0.5 space-y-2 sm:space-y-2.5">
            {activeTab === 'foryou' && (
              <>
                {/* How many people? */}
                <div className="rounded-faq border border-hairline bg-white p-2.5 sm:p-3">
                  <p className="font-body text-xs sm:text-[13px] font-semibold text-darkBrown">
                    How many people today?
                  </p>
                  <div className="mt-1.5 sm:mt-2 grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => handleSelectPeople(num)}
                        className={`rounded-pill border py-1 sm:py-1.5 font-body text-xs sm:text-[13px] font-semibold transition-colors ${
                          selectedPeople === num
                            ? 'border-darkBrown bg-primary text-darkBrown'
                            : 'border-hairline bg-warmWhite/60 text-darkBrown hover:border-darkBrown'
                        }`}
                      >
                        {num === 4 ? '4+' : num}
                      </button>
                    ))}
                  </div>
                  {!isHuddling && groupPlan && (
                    <div className="mt-2 sm:mt-2.5 flex items-center justify-between gap-2 rounded-xl border-2 border-primary bg-primary/25 px-2.5 py-1.5 sm:px-3 sm:py-2">
                      <div>
                        <p className="font-body text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-darkBrown/75">
                          Split for {groupPlan.peopleCount} {groupPlan.peopleCount === 1 ? 'person' : 'people'}
                        </p>
                        <p className="font-body text-sm sm:text-base font-bold text-darkBrown leading-tight">
                          Rs. {groupPlan.perPersonPrice.toLocaleString('en-PK')} / person
                        </p>
                      </div>
                      <span className="rounded-pill bg-darkBrown px-2 py-0.5 sm:px-2.5 sm:py-1 font-body text-[11px] sm:text-xs font-semibold text-warmWhite shrink-0">
                        Total Rs. {groupPlan.totalPrice.toLocaleString('en-PK')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Multi-Buddy Huddle Animation */}
                <BrewBuddyHuddle count={selectedPeople ?? 2} active={isHuddling} />

                {/* Group Plan Result */}
                {!isHuddling && groupPlan && (
                  <div className="rounded-faq border border-hairline bg-white p-2.5 sm:p-3 space-y-1.5 sm:space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-body text-[13px] sm:text-sm font-semibold text-darkBrown">
                        {groupPlan.title}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-pill bg-primary/35 px-2 py-0.5 sm:px-2.5 font-body text-[11px] sm:text-xs font-semibold text-darkBrown">
                          {groupPlan.savingsLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextSeed = groupSeed + 1;
                            setGroupSeed(nextSeed);
                            const refreshed = buildGroupPlan(
                              menuCategories,
                              groupPlan.peopleCount,
                              DEFAULT_BUDDY_SALES_CONFIG,
                              nextSeed
                            );
                            if (refreshed) setGroupPlan(refreshed);
                            playBuddySfx('pop');
                          }}
                          aria-label="New group combo"
                          title="Try another combo"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown transition-colors"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className="font-body text-xs sm:text-[13px] text-darkBrown/85 leading-snug">
                      {groupPlan.pitch}
                    </p>
                    <ul className="space-y-1 sm:space-y-1.5">
                      {groupPlan.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between text-xs sm:text-[13px] font-body border-t border-hairline/60 pt-1 sm:pt-1.5"
                        >
                          <span className="truncate font-medium">{item.product.name}</span>
                          <span className="ml-2 shrink-0 text-darkBrown/80">
                            Rs. {item.variant.price}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => handleAddGroupPlan(groupPlan)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-pill bg-primary py-1.5 sm:py-2 font-body text-xs sm:text-[13px] font-semibold text-darkBrown hover:bg-textOnDark transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span>Add Combo · Rs. {groupPlan.totalPrice}</span>
                    </button>
                  </div>
                )}

                {/* Mood Chips + Surprise Me */}
                <div className="rounded-faq border border-hairline bg-white p-2.5 sm:p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-body text-xs sm:text-[13px] font-semibold text-darkBrown">
                      Or pick your mood
                    </p>
                    <button
                      type="button"
                      onClick={handleSurpriseMe}
                      className="inline-flex items-center gap-1 font-body text-[11px] sm:text-xs font-semibold text-darkBrown underline hover:opacity-80"
                    >
                      <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      Surprise Me
                    </button>
                  </div>
                  <div className="mt-1.5 sm:mt-2 grid grid-cols-4 gap-1.5">
                    {MOOD_OPTIONS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectMood(m.id)}
                        className={`rounded-pill border py-1 sm:py-1.5 font-body text-[11px] sm:text-xs font-semibold transition-colors ${
                          selectedMood === m.id
                            ? 'border-darkBrown bg-darkBrown text-warmWhite'
                            : 'border-hairline bg-warmWhite/60 text-darkBrown hover:border-darkBrown'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mood or Surprise or Time-of-Day Recommendation Cards */}
                {moodRecs.map((rec) => (
                  <RecommendationCard
                    key={rec.id}
                    rec={rec}
                    onAdd={handleAddRecommendation}
                  />
                ))}

                {surpriseRec && (
                  <RecommendationCard
                    rec={surpriseRec}
                    onAdd={handleAddRecommendation}
                    onRefresh={handleSurpriseMe}
                  />
                )}

                {!groupPlan && !isHuddling && moodRecs.length === 0 && !surpriseRec && timeSuggestion && (
                  <RecommendationCard
                    rec={timeSuggestion}
                    onAdd={handleAddRecommendation}
                    onRefresh={handleSurpriseMe}
                  />
                )}
              </>
            )}

            {activeTab === 'trending' && (
              <>
                {spotlightRec && (
                  <RecommendationCard
                    rec={spotlightRec}
                    onAdd={handleAddRecommendation}
                    onRefresh={() => {
                      setSpotlightSeed((s) => s + 1);
                      playBuddySfx('pop');
                    }}
                  />
                )}
                {demandingRecs.map((rec) => (
                  <RecommendationCard
                    key={rec.id}
                    rec={rec}
                    onAdd={handleAddRecommendation}
                    onRefresh={() => {
                      setDemandingSeed((s) => s + 1);
                      playBuddySfx('pop');
                    }}
                  />
                ))}
                {!spotlightRec && demandingRecs.length === 0 && (
                  <p className="text-xs text-darkBrown/70 text-center py-4">
                    Menu is loading — tap View Menu below!
                  </p>
                )}
              </>
            )}

            {activeTab === 'combos' && (
              <>
                {comboPlans.map((plan) => (
                  <div
                    key={plan.title}
                    className="rounded-faq border border-hairline bg-white p-2.5 sm:p-3 space-y-1.5 sm:space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-body text-[13px] sm:text-sm font-semibold text-darkBrown">
                        {plan.title}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-pill bg-primary/35 px-2 py-0.5 sm:px-2.5 font-body text-[11px] sm:text-xs font-semibold text-darkBrown">
                          {plan.savingsLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setComboSeeds((prev) => ({
                              ...prev,
                              [plan.peopleCount]: (prev[plan.peopleCount] ?? 0) + 1,
                            }));
                            playBuddySfx('pop');
                          }}
                          aria-label={`Refresh ${plan.title}`}
                          title="New combo suggestion"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown transition-colors"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <p className="font-body text-xs sm:text-[13px] text-darkBrown/80 leading-snug">
                      {plan.items.map((i) => i.product.name).join(' + ')}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleAddGroupPlan(plan)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-pill bg-primary py-1.5 sm:py-2 font-body text-xs sm:text-[13px] font-semibold text-darkBrown hover:bg-textOnDark transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      <span>Add · Rs. {plan.totalPrice} (Rs. {plan.perPersonPrice}/person)</span>
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* Footer Quick Links */}
          <div className="mt-2 sm:mt-2.5 pt-2 border-t border-hairline shrink-0">
            <div className="grid grid-cols-[1.3fr_1fr_0.9fr] sm:grid-cols-2 gap-1.5">
              <Link
                href="/#menu"
                onClick={() => setIsOpen(false)}
                className="sm:col-span-2 inline-flex min-h-[34px] sm:min-h-[38px] items-center justify-center gap-1 sm:gap-1.5 rounded-pill bg-darkBrown px-2.5 sm:px-3 font-body text-xs sm:text-[13px] font-semibold text-warmWhite hover:opacity-90 transition-opacity"
              >
                <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span className="truncate">{isMobile ? 'Menu' : 'Browse Full Menu'}</span>
              </Link>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] sm:min-h-[36px] items-center justify-center gap-1 rounded-pill bg-[#1E7E45] px-2 sm:px-2.5 font-body text-xs font-semibold text-white hover:bg-[#166534] transition-colors"
              >
                <span>WhatsApp</span>
              </a>
              <a
                href={phoneHref}
                className="inline-flex min-h-[34px] sm:min-h-[36px] items-center justify-center gap-1 rounded-pill border border-hairline bg-white px-2 sm:px-2.5 font-body text-xs font-semibold text-darkBrown hover:border-darkBrown transition-colors"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>Call</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Draggable Animated Mascot Button (hidden on mobile while sheet is open) */}
      {!(isMobile && isOpen) && (
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label={isOpen ? 'Close Brew Buddy' : 'Open Brew Buddy sales assistant (drag to move)'}
          aria-expanded={isOpen}
          style={{ width: `${size}px`, height: `${size}px` }}
          className={`group relative flex items-center justify-center touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-full ${
            isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
          } transition-transform duration-150`}
        >
          <BrewBuddySvg emote={emote} isActive={isDragging || isOpen} />
        </button>
      )}
    </div>
    </>
  );
}

function RecommendationCard({
  rec,
  onAdd,
  onRefresh,
}: {
  rec: BuddyRecommendation;
  onAdd: (rec: BuddyRecommendation) => void;
  onRefresh?: () => void;
}) {
  return (
    <div className="rounded-faq border border-hairline bg-white p-2.5 sm:p-3 space-y-1.5 sm:space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-pill bg-primary/35 px-2 py-0.5 sm:px-2.5 font-body text-[11px] sm:text-xs font-semibold text-darkBrown">
          {rec.badge}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="font-body text-xs sm:text-[13px] font-semibold text-darkBrown">
            Rs. {rec.variant.price}
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label="New suggestion"
              title="Try another suggestion"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      <p className="font-body text-[13px] sm:text-sm font-semibold text-darkBrown leading-snug">
        {rec.product.name}
        <span className="ml-1.5 font-normal text-[11px] sm:text-xs text-darkBrown/75">
          ({rec.variant.name})
        </span>
      </p>
      <p className="font-body text-xs sm:text-[13px] text-darkBrown/85 leading-snug">{rec.pitch}</p>
      <button
        type="button"
        onClick={() => onAdd(rec)}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-pill bg-primary py-1.5 sm:py-2 font-body text-xs sm:text-[13px] font-semibold text-darkBrown hover:bg-textOnDark transition-colors"
      >
        <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <span>Add to Cart</span>
      </button>
    </div>
  );
}
