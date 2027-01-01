'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  Bot,
  Coffee,
  ConciergeBell,
  CupSoda,
  Flame,
  Hand,
  Heart,
  Moon,
  Music,
  Package,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { resolveAssetUrl } from '@/lib/api';
import { formatPhoneHref, formatWhatsAppHref } from '@/lib/format';
import {
  DEFAULT_BUDDY_SALES_CONFIG,
  OBJECTION_FILTERS,
  type BuddyMood,
  type BuddyObjectionFilter,
} from '@/lib/buddySalesConfig';
import {
  buildGroupPlan,
  getCartUpsellSuggestion,
  getMoodRecommendations,
  getMostDemandingSuggestions,
  getObjectionFilteredRecommendations,
  getPrioritizedSpotlight,
  getSurpriseSuggestion,
  getTimeAwareSuggestion,
  recordBuddyConversion,
  type BuddyGroupPlan,
  type BuddyPrioritySignals,
  type BuddyRecommendation,
} from '@/lib/buddySalesEngine';
import {
  isBuddyMuted,
  playBuddySfx,
  setBuddyMuted,
  speakBuddyLine,
  stopBuddySpeech,
} from '@/lib/buddyVoice';
import {
  BrewBuddySvg,
  type BuddyCharacter,
  type BuddyEmote,
} from '@/components/buddy/BrewBuddySvg';
import { BrewBuddyHuddle } from '@/components/buddy/BrewBuddyHuddle';
import { BrewBuddyScreenTour } from '@/components/buddy/BrewBuddyScreenTour';

type BuddyTab = 'foryou' | 'trending' | 'combos';

const POPOVER_WIDTH = 368;
const POPOVER_MAX_HEIGHT = 510;
const BUBBLE_WIDTH = 276;

const AMBIENT_BUBBLES: Array<{ text: string; tab: BuddyTab }> = [
  { text: 'Order Buddy — combos & deals!', tab: 'foryou' },
  { text: "Tap me! I'll pick your order", tab: 'foryou' },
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

const BUDDY_CHARACTER_STORAGE_KEY = 'fb_buddy_character_v1';

const CHARACTER_OPTIONS: Array<{
  id: BuddyCharacter;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
    { id: 'classic', label: 'Classic Buddy', Icon: Bot },
    { id: 'waiter', label: 'Waiter Buddy', Icon: ConciergeBell },
    { id: 'girl', label: 'Girl Buddy', Icon: Heart },
  ];

const EMOTE_OPTIONS: Array<{
  id: BuddyEmote;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
    { id: 'wave', label: 'Wave', Icon: Hand },
    { id: 'serve', label: 'Serve', Icon: Coffee },
    { id: 'dance', label: 'Dance', Icon: Music },
    { id: 'sip', label: 'Sip', Icon: CupSoda },
    { id: 'salute', label: 'Salute', Icon: ShieldCheck },
    { id: 'sleep', label: 'Sleep', Icon: Moon },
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
  const [character, setCharacter] = useState<BuddyCharacter>(() => {
    if (typeof window === 'undefined') return 'girl';
    try {
      const saved = window.localStorage.getItem(BUDDY_CHARACTER_STORAGE_KEY);
      if (saved === 'classic' || saved === 'waiter' || saved === 'girl') return saved;
    } catch {
      // Ignore storage read errors
    }
    return 'girl';
  });
  const [isMuted, setIsMuted] = useState(false);

  const handleSelectCharacter = (next: BuddyCharacter) => {
    setCharacter(next);
    setEmote(next === 'waiter' ? 'serve' : next === 'girl' ? 'wave' : 'excited');
    playBuddySfx('pop');
    try {
      window.localStorage.setItem(BUDDY_CHARACTER_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  const handleTriggerEmote = (next: BuddyEmote) => {
    setEmote(next);
    playBuddySfx(next === 'dance' ? 'celebrate' : 'pop');
  };

  const [selectedPeople, setSelectedPeople] = useState<number | null>(null);
  const [isHuddling, setIsHuddling] = useState(false);
  const [isTouring, setIsTouring] = useState(false);
  const [groupPlan, setGroupPlan] = useState<BuddyGroupPlan | null>(null);
  const [showPeopleBanner, setShowPeopleBanner] = useState(false);
  const [jumpIndex, setJumpIndex] = useState(0);
  const [selectedMood, setSelectedMood] = useState<BuddyMood | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<BuddyObjectionFilter | null>(null);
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
  const [swayAngle, setSwayAngle] = useState(0);
  const [showOrbitControls, setShowOrbitControls] = useState(false);
  const [isDashing, setIsDashing] = useState(false);
  const [smokeOrigin, setSmokeOrigin] = useState<{ x: number; y: number; key: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const huddleTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const dashTimerRef = useRef<number | null>(null);
  const swayResetTimerRef = useRef<number | null>(null);
  const lastDragXRef = useRef<number>(0);
  const lastActivityRef = useRef<number>(Date.now());
  const lastDashAtRef = useRef<number>(0);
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
      if (swayResetTimerRef.current) window.clearTimeout(swayResetTimerRef.current);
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

  const remoteBuddy = publicConfig?.buddyConfig ?? null;
  const isBuddyEnabled = remoteBuddy?.enabled !== false;

  useEffect(() => {
    if (!isBuddyEnabled) {
      stopBuddySpeech();
      return;
    }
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
  }, [clampPos, isBuddyEnabled]);

  useEffect(() => {
    if (!isBuddyEnabled || !isOpen) {
      if (!isTouring || !isBuddyEnabled) stopBuddySpeech();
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
  }, [isBuddyEnabled, isOpen, isTouring]);
  const freeDeliveryThresholdRs = remoteBuddy?.freeDeliveryThresholdRs ?? 0;

  const effectiveSalesConfig = useMemo(
    () => ({
      ...DEFAULT_BUDDY_SALES_CONFIG,
      upsellThresholdRs:
        remoteBuddy?.upsellThresholdRs ?? DEFAULT_BUDDY_SALES_CONFIG.upsellThresholdRs,
      freeDeliveryThresholdRs,
    }),
    [remoteBuddy?.upsellThresholdRs, freeDeliveryThresholdRs]
  );
  const highMarginIds = useMemo(
    () => remoteBuddy?.highMarginProductIds ?? [],
    [remoteBuddy?.highMarginProductIds]
  );
  const clearanceIds = useMemo(
    () => remoteBuddy?.clearanceProductIds ?? [],
    [remoteBuddy?.clearanceProductIds]
  );
  const clearanceBadgeText = remoteBuddy?.clearanceBadgeText;
  const bestsellerIds = useMemo(
    () => publicConfig?.bestsellerProductIds ?? remoteBuddy?.bestsellerProductIds ?? [],
    [publicConfig?.bestsellerProductIds, remoteBuddy?.bestsellerProductIds]
  );
  const spotlightIds = useMemo(
    () => remoteBuddy?.spotlightProductIds ?? [],
    [remoteBuddy?.spotlightProductIds]
  );
  const excludedCategoryIds = useMemo(
    () => remoteBuddy?.excludedCategoryIds ?? [],
    [remoteBuddy?.excludedCategoryIds]
  );
  const excludedProductIds = useMemo(
    () => remoteBuddy?.excludedProductIds ?? [],
    [remoteBuddy?.excludedProductIds]
  );
  const adminDemandingIds = useMemo(
    () => remoteBuddy?.mostDemandingProductIds ?? [],
    [remoteBuddy?.mostDemandingProductIds]
  );
  const mixAutoBestsellersInTrending = remoteBuddy?.mixAutoBestsellersInTrending === true;
  const demandingIds = useMemo(() => {
    if (adminDemandingIds.length > 0 && !mixAutoBestsellersInTrending) {
      return adminDemandingIds;
    }
    const merged = [...adminDemandingIds, ...bestsellerIds];
    return Array.from(new Set(merged));
  }, [adminDemandingIds, bestsellerIds, mixAutoBestsellersInTrending]);

  const inCartProductIds = useMemo(() => cartItems.map((i) => i.productId), [cartItems]);
  const allExcludedProductIds = useMemo(
    () => [...inCartProductIds, ...excludedProductIds],
    [inCartProductIds, excludedProductIds]
  );

  const prioritySignals: BuddyPrioritySignals = useMemo(
    () => ({
      highMarginIds,
      clearanceIds,
      clearanceBadgeText,
      bestsellerIds,
      spotlightIds,
      upsellProductIds: remoteBuddy?.upsellProductIds ?? [],
      excludeProductIds: allExcludedProductIds,
      excludedCategoryIds,
      tonePreset: remoteBuddy?.tonePreset,
    }),
    [
      highMarginIds,
      clearanceIds,
      clearanceBadgeText,
      bestsellerIds,
      spotlightIds,
      remoteBuddy?.upsellProductIds,
      allExcludedProductIds,
      excludedCategoryIds,
      remoteBuddy?.tonePreset,
    ]
  );

  const currentTimeSlot = useMemo(() => {
    const h = new Date().getHours();
    if (h >= 6 && h <= 11) return 'morning';
    if (h >= 12 && h <= 16) return 'afternoon';
    if (h >= 17 && h <= 21) return 'evening';
    return 'latenight';
  }, []);

  const timeSuggestion = useMemo(
    () =>
      getTimeAwareSuggestion(menuCategories, undefined, effectiveSalesConfig, allExcludedProductIds, {
        excludedCategoryIds,
        overrideProductIds: remoteBuddy?.timeSlotProductIds?.[currentTimeSlot],
      }),
    [
      menuCategories,
      effectiveSalesConfig,
      allExcludedProductIds,
      excludedCategoryIds,
      remoteBuddy?.timeSlotProductIds,
      currentTimeSlot,
    ]
  );

  const spotlightRec = useMemo(
    () => getPrioritizedSpotlight(menuCategories, effectiveSalesConfig, spotlightSeed, prioritySignals),
    [menuCategories, effectiveSalesConfig, spotlightSeed, prioritySignals]
  );

  const demandingRecs = useMemo(
    () =>
      getMostDemandingSuggestions(
        menuCategories,
        effectiveSalesConfig,
        3,
        demandingSeed,
        demandingIds,
        allExcludedProductIds,
        {
          excludedCategoryIds,
          strictPriorityOnly: adminDemandingIds.length > 0 && !mixAutoBestsellersInTrending,
        }
      ),
    [
      menuCategories,
      effectiveSalesConfig,
      demandingSeed,
      demandingIds,
      allExcludedProductIds,
      excludedCategoryIds,
      adminDemandingIds.length,
      mixAutoBestsellersInTrending,
    ]
  );

  const moodRecs = useMemo(
    () =>
      selectedMood
        ? getMoodRecommendations(menuCategories, selectedMood, 3, allExcludedProductIds, {
            excludedCategoryIds,
            overrideProductIds: remoteBuddy?.moodProductIds?.[selectedMood],
          })
        : [],
    [menuCategories, selectedMood, allExcludedProductIds, excludedCategoryIds, remoteBuddy?.moodProductIds]
  );

  const objectionRecs = useMemo(
    () =>
      selectedFilter
        ? getObjectionFilteredRecommendations(menuCategories, selectedFilter, 3, allExcludedProductIds, {
            excludedCategoryIds,
            overrideProductIds: remoteBuddy?.filterProductIds?.[selectedFilter],
          })
        : [],
    [
      menuCategories,
      selectedFilter,
      allExcludedProductIds,
      excludedCategoryIds,
      remoteBuddy?.filterProductIds,
    ]
  );

  const groupPlanOpts = useMemo(
    () => ({
      excludedCategoryIds,
      excludedProductIds,
      groupDrinkProductIds: remoteBuddy?.groupDrinkProductIds,
      groupTreatProductIds: remoteBuddy?.groupTreatProductIds,
      groupPlanCounts: remoteBuddy?.groupPlanCounts,
    }),
    [
      excludedCategoryIds,
      excludedProductIds,
      remoteBuddy?.groupDrinkProductIds,
      remoteBuddy?.groupTreatProductIds,
      remoteBuddy?.groupPlanCounts,
    ]
  );

  const comboPlans = useMemo(
    () =>
      [1, 2, 4]
        .map((n) =>
          buildGroupPlan(
            menuCategories,
            n,
            effectiveSalesConfig,
            comboSeeds[n] ?? 0,
            inCartProductIds,
            groupPlanOpts
          )
        )
        .filter((plan): plan is BuddyGroupPlan => plan !== null),
    [menuCategories, effectiveSalesConfig, comboSeeds, inCartProductIds, groupPlanOpts]
  );

  // React to new cart additions with an upsell suggestion
  useEffect(() => {
    if (!isBuddyEnabled) {
      prevItemCountRef.current = itemCount;
      return;
    }
    if (itemCount > prevItemCountRef.current && menuCategories.length > 0) {
      const upsell = getCartUpsellSuggestion(
        menuCategories,
        cartItems,
        subtotal,
        effectiveSalesConfig,
        {
          ...prioritySignals,
          freeDeliveryThresholdRs,
        }
      );
      setEmote('dance');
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
  }, [
    isBuddyEnabled,
    itemCount,
    cartItems,
    subtotal,
    menuCategories,
    isOpen,
    effectiveSalesConfig,
    prioritySignals,
    freeDeliveryThresholdRs,
  ]);

  // Track real user interaction so Buddy only auto-dashes when genuinely idle (>= 5s)
  useEffect(() => {
    if (!isBuddyEnabled) return;
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointermove', markActive, { passive: true });
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('wheel', markActive, { passive: true });
    window.addEventListener('scroll', markActive, { passive: true, capture: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('touchstart', markActive, { passive: true });
    window.addEventListener('touchmove', markActive, { passive: true });
    return () => {
      window.removeEventListener('pointermove', markActive);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('wheel', markActive);
      window.removeEventListener('scroll', markActive, { capture: true });
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('touchstart', markActive);
      window.removeEventListener('touchmove', markActive);
    };
  }, [isBuddyEnabled]);

  useEffect(() => {
    if (!isOpen) {
      lastActivityRef.current = Date.now();
    }
  }, [isOpen]);

  // Auto-dash to a new spot only when closed & genuinely idle (>= 5s with no user interaction)
  useEffect(() => {
    if (!isBuddyEnabled || isOpen || isDragging || isTouring || isHuddling || !pos) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastActivityRef.current < 5000) return;
      if (now - lastDashAtRef.current < 9500) return;
      lastDashAtRef.current = now;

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
    }, 5000);

    return () => window.clearInterval(interval);
  }, [isBuddyEnabled, isOpen, isDragging, isTouring, isHuddling, pos !== null, viewport.w, viewport.h, clampPos]);

  const ambientSlides = useMemo(() => {
    const customMsgs = (remoteBuddy?.ambientMessages ?? [])
      .map((t) => t.trim())
      .filter((t) => t.length > 0)
      .map((text) => ({ kind: 'text' as const, text, tab: 'foryou' as BuddyTab }));
    const textSlides =
      customMsgs.length > 0
        ? customMsgs
        : AMBIENT_BUBBLES.map((b) => ({ kind: 'text' as const, text: b.text, tab: b.tab }));

    if (remoteBuddy?.showAmbientProductImages === false) {
      return textSlides;
    }

    const excludedCats = new Set(excludedCategoryIds);
    const excludedProds = new Set(excludedProductIds);
    const preferredIds = new Set(remoteBuddy?.ambientImageProductIds ?? []);

    const imageProducts = menuCategories
      .filter((cat) => !excludedCats.has(cat.id))
      .flatMap((cat) => cat.products ?? [])
      .filter(
        (p) =>
          p.isAvailable &&
          !excludedProds.has(p.id) &&
          Boolean(resolveAssetUrl(p.imageUrl)) &&
          (preferredIds.size === 0 || preferredIds.has(p.id))
      );

    if (imageProducts.length === 0) {
      return textSlides;
    }

    // Interleave text messages with random product image previews
    const shuffledImages = [...imageProducts].sort((a, b) => {
      const ha = (a.id.charCodeAt(0) * 31 + a.name.length) % 97;
      const hb = (b.id.charCodeAt(0) * 31 + b.name.length) % 97;
      return ha - hb;
    });

    const combined: Array<
      | { kind: 'text'; text: string; tab: BuddyTab }
      | { kind: 'image'; productId: string; productName: string; imageUrl: string }
    > = [];

    const maxLen = Math.max(textSlides.length, shuffledImages.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < textSlides.length) {
        combined.push(textSlides[i]);
      }
      const imgProd = shuffledImages[i % shuffledImages.length];
      const resolved = resolveAssetUrl(imgProd.imageUrl);
      if (resolved) {
        combined.push({
          kind: 'image',
          productId: imgProd.id,
          productName: imgProd.name,
          imageUrl: resolved,
        });
      }
    }
    return combined;
  }, [
    remoteBuddy?.ambientMessages,
    remoteBuddy?.showAmbientProductImages,
    remoteBuddy?.ambientImageProductIds,
    excludedCategoryIds,
    excludedProductIds,
    menuCategories,
  ]);

  // Rotate 2-3 word Gen-Z comic speech bubble & product image previews above Buddy when closed
  useEffect(() => {
    if (!isBuddyEnabled || isOpen || proactiveBubble || ambientSlides.length === 0) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setAmbientIndex((prev) => (prev + 1) % ambientSlides.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [isBuddyEnabled, isOpen, proactiveBubble, ambientSlides.length]);

  // 18s idle nudge when cart is empty and popover is closed
  useEffect(() => {
    if (!isBuddyEnabled || isOpen || itemCount > 0 || menuCategories.length === 0) return;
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
  }, [isBuddyEnabled, isOpen, itemCount, menuCategories.length, spotlightRec, timeSuggestion]);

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
      setIsOpen(false);
      openCart();
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => {
        setAddedFeedback(null);
        setEmote('idle');
      }, 2400);
    },
    [addItem, openCart]
  );

  const handleAddGroupPlan = useCallback(
    (plan: BuddyGroupPlan) => {
      for (const item of plan.items) {
        const qty = item.quantity ?? 1;
        addItem({
          productId: item.product.id,
          productName: item.product.name,
          imageUrl: item.product.imageUrl,
          productVariantId: item.variant.id,
          variantName: item.variant.name,
          unitPrice: item.variant.price,
          quantity: qty,
          modifiers: [],
          addedViaBuddy: true,
        });
        recordBuddyConversion(item.variant.price * qty);
      }
      setEmote('excited');
      playBuddySfx('celebrate');
      speakBuddyLine(`${plan.title} added to your cart!`);
      setAddedFeedback(`${plan.title} added (${plan.items.length} items)!`);
      setIsOpen(false);
      openCart();
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => {
        setAddedFeedback(null);
        setEmote('idle');
      }, 2600);
    },
    [addItem, openCart]
  );

  const scrollToPlanItem = useCallback((plan: BuddyGroupPlan, index = 0): boolean => {
    if (!plan || plan.items.length === 0) return false;
    const len = plan.items.length;
    for (let offset = 0; offset < len; offset++) {
      const targetIdx = (index + offset) % len;
      const el = document.querySelector<HTMLElement>(
        `[data-buddy-product-id="${plan.items[targetIdx].product.id}"]`
      );
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('brew-buddy-card-highlight');
        window.setTimeout(() => {
          el.classList.remove('brew-buddy-card-highlight');
        }, 2600);
        setJumpIndex((targetIdx + 1) % len);
        return true;
      }
    }
    return false;
  }, []);

  const handleSelectPeople = (count: number) => {
    setSelectedPeople(count);
    setSelectedMood(null);
    setSelectedFilter(null);
    setSurpriseRec(null);
    setJumpIndex(0);

    if (huddleTimerRef.current) window.clearTimeout(huddleTimerRef.current);

    const finalizePlan = (plan: BuddyGroupPlan | null) => {
      setIsHuddling(false);
      setGroupPlan(plan);
      if (plan && plan.items.length > 0) {
        setShowPeopleBanner(true);
        const foundOnPage = scrollToPlanItem(plan, 0);
        if (foundOnPage) {
          setIsOpen(false);
          setIsTouring(true);
        } else {
          // Keep popover open so user sees the picks even if not on menu page
          setEmote('barista');
          playBuddySfx('chime');
          speakBuddyLine(plan.pitch);
        }
      } else {
        setEmote('barista');
        playBuddySfx('chime');
      }
    };

    if (count >= 2) {
      setIsHuddling(true);
      setIsTouring(false);
      setGroupPlan(null);
      setShowPeopleBanner(false);
      setEmote('thinking');
      playBuddySfx('huddle');
      speakBuddyLine(`Hold on! Calling ${count} buddies to show you our picks!`);
      huddleTimerRef.current = window.setTimeout(() => {
        const plan = buildGroupPlan(
          menuCategories,
          count,
          effectiveSalesConfig,
          0,
          inCartProductIds,
          groupPlanOpts
        );
        finalizePlan(plan);
      }, 1100);
    } else {
      const plan = buildGroupPlan(
        menuCategories,
        1,
        effectiveSalesConfig,
        0,
        inCartProductIds,
        groupPlanOpts
      );
      finalizePlan(plan);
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
    setSelectedFilter(null);
    setSelectedPeople(null);
    setGroupPlan(null);
    setSurpriseRec(null);
    setEmote('whisper');
    playBuddySfx('pop');
    speakBuddyLine(`Ooh, ${mood} mood! Check these out.`);
  };

  const handleSelectFilter = (filter: BuddyObjectionFilter) => {
    setSelectedFilter((prev) => (prev === filter ? null : filter));
    setSelectedMood(null);
    setSelectedPeople(null);
    setGroupPlan(null);
    setSurpriseRec(null);
    setEmote('barista');
    playBuddySfx('pop');
  };

  const handleSurpriseMe = () => {
    setSelectedPeople(null);
    setGroupPlan(null);
    setSelectedMood(null);
    setSelectedFilter(null);
    setEmote('thinking');
    playBuddySfx('pop');
    const rec = getSurpriseSuggestion(menuCategories, Date.now(), allExcludedProductIds, {
      excludedCategoryIds,
    });
    setSurpriseRec(rec);
    if (rec) {
      setEmote('whisper');
      speakBuddyLine(`I have a suggestion! Try ${rec.product.name}.`);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastDragXRef.current = e.clientX;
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
      const stepDx = e.clientX - lastDragXRef.current;
      lastDragXRef.current = e.clientX;
      if (Math.abs(stepDx) > 0.5) {
        const nextAngle = Math.max(-28, Math.min(28, stepDx * 1.6));
        setSwayAngle(nextAngle);
        if (swayResetTimerRef.current) window.clearTimeout(swayResetTimerRef.current);
        swayResetTimerRef.current = window.setTimeout(() => {
          setSwayAngle(0);
        }, 110);
      }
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
    if (swayResetTimerRef.current) window.clearTimeout(swayResetTimerRef.current);
    setSwayAngle(0);

    if (!wasDragged) {
      setIsOpen((prev) => {
        const next = !prev;
        if (next) {
          setProactiveBubble(null);
          setEmote(character === 'waiter' ? 'serve' : 'wave');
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
        character={character}
        onComplete={handleTourComplete}
      />

      {/* Sticky Floating Pink Banner for People-Count Picks (never leaves user wondering) */}
      {showPeopleBanner && groupPlan && groupPlan.items.length > 0 && (
        <div
          role="region"
          aria-label="Brew Buddy group picks"
          className="fixed top-[74px] left-1/2 -translate-x-1/2 z-[46] w-[calc(100%-20px)] max-w-lg rounded-2xl border-2 border-pink-500 bg-pink-50/95 backdrop-blur-sm px-3 py-2 shadow-[0_0_26px_-2px_rgba(236,72,153,0.55)] text-darkBrown"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-body text-xs sm:text-[13px] font-bold text-pink-950 truncate">
                <Sparkles className="inline h-3.5 w-3.5 text-pink-600 mr-1 -mt-0.5" />
                Buddy picked {groupPlan.items.length} {groupPlan.items.length === 1 ? 'item' : 'items'} for {groupPlan.peopleCount}{' '}
                {groupPlan.peopleCount === 1 ? 'person' : 'people'} · Rs. {groupPlan.totalPrice.toLocaleString('en-PK')} (Rs.{' '}
                {groupPlan.perPersonPrice.toLocaleString('en-PK')}/person)
              </p>
              <p className="font-body text-[11px] text-pink-800/90 truncate">
                {groupPlan.items.map((i) => i.product.name).join(' + ')}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const scrolled = scrollToPlanItem(groupPlan, jumpIndex);
                  if (!scrolled) {
                    setIsOpen(true);
                    setActiveTab('foryou');
                  }
                  playBuddySfx('pop');
                }}
                className="inline-flex items-center gap-1 rounded-pill border border-pink-400 bg-white px-2.5 py-1 font-body text-xs font-semibold text-pink-900 hover:bg-pink-100 transition-colors"
              >
                <ArrowDown className="h-3 w-3" />
                <span>View</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleAddGroupPlan(groupPlan);
                  setShowPeopleBanner(false);
                }}
                className="rounded-pill bg-pink-600 px-2.5 py-1 font-body text-xs font-semibold text-white hover:bg-pink-700 transition-colors whitespace-nowrap"
              >
                Add to Cart
              </button>
              <button
                type="button"
                onClick={() => setShowPeopleBanner(false)}
                aria-label="Dismiss Buddy picks banner"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-pink-700 hover:bg-pink-200/70 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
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
        {/* Gen-Z Comic Speech Bubble & Product Image Preview above Buddy when Closed */}
        {!isOpen && !proactiveBubble && !isDragging && ambientSlides.length > 0 && (() => {
          const currentSlide = ambientSlides[ambientIndex % ambientSlides.length];
          const anchorRight = pos.x + size / 2 > viewport.w / 2;
          const tailOffset = Math.max(18, Math.round(size / 2) - 5);
          return (
            <button
              type="button"
              onClick={() => {
                if (currentSlide.kind === 'image') {
                  const el = document.querySelector<HTMLElement>(
                    `[data-buddy-product-id="${currentSlide.productId}"]`
                  );
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el.classList.add('brew-buddy-card-highlight');
                    window.setTimeout(() => el.classList.remove('brew-buddy-card-highlight'), 2400);
                  }
                  setActiveTab('foryou');
                  setIsOpen(true);
                  setEmote('excited');
                  playBuddySfx('pop');
                  return;
                }
                setActiveTab(currentSlide.tab);
                setIsOpen(true);
                setEmote(currentSlide.tab === 'trending' ? 'whisper' : 'barista');
                playBuddySfx('pop');
                speakBuddyLine(currentSlide.text.replace(/[^\w\s?$.!]/g, ''));
              }}
              style={{
                ...(anchorRight ? { right: '0px' } : { left: '0px' }),
                ...(openAbove ? { bottom: `${size + 10}px` } : { top: `${size + 10}px` }),
                maxWidth: `${Math.max(180, viewport.w - 24)}px`,
              }}
              className={`absolute rounded-2xl border-2 border-pink-500 bg-pink-50 shadow-[0_0_22px_-4px_rgba(236,72,153,0.52)] text-pink-950 hover:scale-105 transition-transform cursor-pointer ${
                currentSlide.kind === 'image'
                  ? 'p-1.5'
                  : 'min-w-[150px] max-w-[240px] sm:max-w-[260px] px-3 py-1.5 sm:px-3.5 sm:py-2 text-center'
              }`}
              aria-label={
                currentSlide.kind === 'image'
                  ? `Brew Buddy preview: ${currentSlide.productName}`
                  : `Brew Buddy says: ${currentSlide.text}`
              }
            >
              {currentSlide.kind === 'image' ? (
                <img
                  key={currentSlide.productId}
                  src={currentSlide.imageUrl}
                  alt={currentSlide.productName}
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl object-cover block"
                />
              ) : (
                <span
                  key={ambientIndex}
                  className="block font-body text-xs sm:text-[13px] font-semibold text-pink-950 leading-tight break-words"
                >
                  {currentSlide.text}
                </span>
              )}
              {/* Speech bubble tail pointing to Buddy */}
              <span
                aria-hidden="true"
                style={anchorRight ? { right: `${tailOffset}px` } : { left: `${tailOffset}px` }}
                className={`absolute h-2.5 w-2.5 rotate-45 bg-pink-50 border-pink-500 ${openAbove
                  ? '-bottom-[6px] border-r-2 border-b-2'
                  : '-top-[6px] border-l-2 border-t-2'
                  }`}
              />
            </button>
          );
        })()}

        {/* Proactive Floating Speech Bubble when Closed */}
        {!isOpen && proactiveBubble && (
          <div
            style={{
              width: `${effectiveBubbleWidth}px`,
              left: `${bubbleLeft}px`,
              ...(openAbove ? { bottom: `${size + 10}px` } : { top: `${size + 10}px` }),
            }}
            className="absolute rounded-card border-2 border-pink-500 bg-pink-50 p-3.5 shadow-[0_0_24px_-4px_rgba(236,72,153,0.52)] text-darkBrown"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-pill bg-pink-500/15 border border-pink-400/50 px-2.5 py-0.5 font-body text-xs font-semibold text-pink-800">
                <Sparkles className="h-3.5 w-3.5 text-pink-600" />
                {proactiveBubble.title}
              </span>
              <button
                type="button"
                onClick={() => setProactiveBubble(null)}
                aria-label="Dismiss suggestion"
                className="text-pink-700/70 hover:text-pink-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 font-body text-[13px] font-normal text-pink-950 leading-snug">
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
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-pill bg-pink-600 px-3 py-2 font-body text-xs font-semibold text-white hover:bg-pink-700 transition-colors"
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
                  className="rounded-pill border border-pink-400 bg-white px-3 py-2 font-body text-xs font-semibold text-pink-900 hover:bg-pink-100"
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
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-hairline shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                {isMobile ? (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white border border-hairline p-0.5 shrink-0">
                    <BrewBuddySvg emote={emote} character={character} isActive className="h-full w-full" />
                  </span>
                ) : (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-darkBrown p-1 shrink-0">
                    <img
                      src="/images/logo-mark-cream.png"
                      alt="Fizz & Brew"
                      className="h-full w-full object-contain"
                    />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-label text-xs sm:text-sm uppercase tracking-wider text-darkBrown leading-none truncate">
                    Brew Buddy
                  </p>
                  <p className="font-body text-[10px] text-pink-700 font-medium leading-tight mt-0.5 truncate">
                    Cafe Order Buddy · Combos &amp; Deals
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Unmute Brew Buddy voice' : 'Mute Brew Buddy voice'}
                  title={isMuted ? 'Unmute voice' : 'Mute voice'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-white text-darkBrown hover:border-darkBrown transition-colors"
                >
                  {isMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close assistant"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-white text-darkBrown hover:border-darkBrown transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Sales Mode Tabs */}
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-pill bg-white p-0.5 border border-hairline shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('foryou')}
                className={`inline-flex items-center justify-center gap-1 rounded-pill py-1 font-body text-[11px] font-semibold transition-colors ${activeTab === 'foryou'
                  ? 'bg-darkBrown text-warmWhite'
                  : 'text-darkBrown/80 hover:text-darkBrown'
                  }`}
              >
                <Users className="h-3 w-3" />
                <span>For You</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('trending');
                  setEmote('whisper');
                  playBuddySfx('pop');
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-pill py-1 font-body text-[11px] font-semibold transition-colors ${activeTab === 'trending'
                  ? 'bg-darkBrown text-warmWhite'
                  : 'text-darkBrown/80 hover:text-darkBrown'
                  }`}
              >
                <Flame className="h-3 w-3" />
                <span>Trending</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('combos');
                  setEmote('barista');
                  playBuddySfx('pop');
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-pill py-1 font-body text-[11px] font-semibold transition-colors ${activeTab === 'combos'
                  ? 'bg-darkBrown text-warmWhite'
                  : 'text-darkBrown/80 hover:text-darkBrown'
                  }`}
              >
                <Package className="h-3 w-3" />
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
                  {/* Friendly Onboarding Intro (Compact) */}
                  <div className="rounded-lg border border-pink-400/70 bg-pink-50 px-2 py-1">
                    <p className="font-body text-[10.5px] text-pink-950 leading-tight">
                      <Sparkles className="inline h-3 w-3 text-pink-600 mr-1 -mt-0.5" />
                      <span className="font-semibold">Order Buddy:</span> Pick people or mood for instant combos!
                    </p>
                  </div>

                  {/* Free Delivery Progress Bar */}
                  {freeDeliveryThresholdRs > 0 && (
                    <div className="rounded-faq border border-hairline bg-white p-2.5">
                      <div className="flex items-center justify-between text-[11px] sm:text-xs font-body font-semibold text-darkBrown">
                        <span>
                          {subtotal >= freeDeliveryThresholdRs
                            ? 'FREE delivery unlocked!'
                            : `Add Rs. ${Math.max(0, Math.round(freeDeliveryThresholdRs - subtotal)).toLocaleString('en-PK')} more for FREE delivery`}
                        </span>
                        <span className="text-darkBrown/75">
                          {Math.min(100, Math.round((subtotal / freeDeliveryThresholdRs) * 100))}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-warmWhite border border-hairline/60">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.round((subtotal / freeDeliveryThresholdRs) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* How many people? (Compact inline selector) */}
                  <div className="rounded-xl border border-hairline bg-white px-2.5 py-1.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-body text-[11px] font-semibold text-darkBrown shrink-0">
                        People:
                      </p>
                      <div className="grid grid-cols-4 gap-1 flex-1 max-w-[180px]">
                        {[1, 2, 3, 4].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => handleSelectPeople(num)}
                            className={`rounded-pill border py-0.5 font-body text-[11px] font-semibold transition-colors ${selectedPeople === num
                              ? 'border-darkBrown bg-primary text-darkBrown'
                              : 'border-hairline bg-warmWhite/60 text-darkBrown hover:border-darkBrown'
                              }`}
                          >
                            {num === 4 ? '4+' : num}
                          </button>
                        ))}
                      </div>
                    </div>
                    {!isHuddling && groupPlan && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-pink-500/80 bg-pink-100/80 px-2 py-1 shadow-[0_0_12px_-4px_rgba(236,72,153,0.35)]">
                        <p className="font-body text-[11px] font-bold text-pink-950 truncate">
                          Rs. {groupPlan.perPersonPrice.toLocaleString('en-PK')}/person
                          <span className="ml-1 font-medium text-pink-800">
                            ({groupPlan.peopleCount}p)
                          </span>
                        </p>
                        <span className="rounded-pill bg-pink-600 px-2 py-0.5 font-body text-[10px] font-semibold text-white shrink-0">
                          Total Rs. {groupPlan.totalPrice.toLocaleString('en-PK')}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Multi-Buddy Huddle Animation */}
                  <BrewBuddyHuddle count={selectedPeople ?? 2} active={isHuddling} character={character} />

                  {/* Group Plan Result */}
                  {!isHuddling && groupPlan && (
                    <div className="rounded-faq border-2 border-pink-500 bg-pink-50 p-2.5 sm:p-3 space-y-1.5 sm:space-y-2 shadow-[0_0_22px_-4px_rgba(236,72,153,0.45)]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-body text-[13px] sm:text-sm font-semibold text-pink-950">
                          {groupPlan.title}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-pill bg-pink-500/15 border border-pink-400/50 px-2 py-0.5 sm:px-2.5 font-body text-[11px] sm:text-xs font-semibold text-pink-800">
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
                                effectiveSalesConfig,
                                nextSeed,
                                inCartProductIds,
                                groupPlanOpts
                              );
                              if (refreshed) setGroupPlan(refreshed);
                              playBuddySfx('pop');
                            }}
                            aria-label="New group combo"
                            title="Try another combo"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-pink-400 bg-white text-pink-800 hover:border-pink-600 transition-colors"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <p className="font-body text-xs sm:text-[13px] text-pink-950/90 leading-snug">
                        {groupPlan.pitch}
                      </p>
                      <ul className="space-y-1 sm:space-y-1.5">
                        {groupPlan.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-body border-t border-pink-200 pt-1 sm:pt-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <BuddyItemThumb
                                imageUrl={item.product.imageUrl}
                                name={item.product.name}
                                className="h-7 w-7 rounded-lg"
                              />
                              <span className="truncate font-medium text-pink-950">
                                {(item.quantity ?? 1) > 1 ? `${item.quantity}x ` : ''}
                                {item.product.name}
                              </span>
                            </div>
                            <span className="shrink-0 text-pink-900/80">
                              Rs. {item.variant.price * (item.quantity ?? 1)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => handleAddGroupPlan(groupPlan)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-pill bg-pink-600 py-1.5 sm:py-2 font-body text-xs sm:text-[13px] font-semibold text-white hover:bg-pink-700 transition-colors"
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
                          className={`rounded-pill border py-1 sm:py-1.5 font-body text-[11px] sm:text-xs font-semibold transition-colors ${selectedMood === m.id
                            ? 'border-darkBrown bg-darkBrown text-warmWhite'
                            : 'border-hairline bg-warmWhite/60 text-darkBrown hover:border-darkBrown'
                            }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {OBJECTION_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleSelectFilter(f.id)}
                          className={`rounded-pill border px-2.5 py-0.5 font-body text-[10px] sm:text-[11px] font-semibold transition-colors ${selectedFilter === f.id
                            ? 'border-darkBrown bg-primary text-darkBrown'
                            : 'border-hairline bg-warmWhite/60 text-darkBrown/80 hover:border-darkBrown'
                            }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mood, Filter, Surprise or Time-of-Day Recommendation Cards */}
                  {objectionRecs.map((rec) => (
                    <RecommendationCard
                      key={rec.id}
                      rec={rec}
                      onAdd={handleAddRecommendation}
                    />
                  ))}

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

                  {!groupPlan &&
                    !isHuddling &&
                    moodRecs.length === 0 &&
                    objectionRecs.length === 0 &&
                    !surpriseRec &&
                    timeSuggestion && (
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
                      className="rounded-faq border-2 border-pink-400/80 bg-pink-50/90 p-2.5 sm:p-3 space-y-1.5 sm:space-y-2 shadow-[0_0_18px_-4px_rgba(236,72,153,0.38)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-body text-[13px] sm:text-sm font-semibold text-pink-950">
                          {plan.title}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-pill bg-pink-500/15 border border-pink-400/50 px-2 py-0.5 sm:px-2.5 font-body text-[11px] sm:text-xs font-semibold text-pink-800">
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
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-pink-400 bg-white text-pink-800 hover:border-pink-600 transition-colors"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {plan.items.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-white/85 border border-pink-200 px-1.5 py-0.5 text-[11px] font-medium text-pink-950"
                          >
                            <BuddyItemThumb
                              imageUrl={item.product.imageUrl}
                              name={item.product.name}
                              className="h-5 w-5 rounded"
                            />
                            <span className="truncate max-w-[130px]">
                              {(item.quantity ?? 1) > 1 ? `${item.quantity}x ` : ''}
                              {item.product.name}
                            </span>
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddGroupPlan(plan)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-pill bg-pink-600 py-1.5 sm:py-2 font-body text-xs sm:text-[13px] font-semibold text-white hover:bg-pink-700 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <span>Add · Rs. {plan.totalPrice} (Rs. {plan.perPersonPrice}/person)</span>
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Footer Quick Links (Single compact row) */}
            <div className="mt-1.5 pt-1.5 border-t border-hairline shrink-0">
              <div className="grid grid-cols-[1.2fr_1fr_0.9fr] gap-1.5">
                <Link
                  href="/#menu"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex min-h-[30px] items-center justify-center gap-1 rounded-pill bg-darkBrown px-2 font-body text-[11px] font-semibold text-warmWhite hover:opacity-90 transition-opacity"
                >
                  <ShoppingBag className="h-3 w-3 shrink-0" />
                  <span className="truncate">Menu</span>
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[30px] items-center justify-center gap-1 rounded-pill bg-[#1E7E45] px-2 font-body text-[11px] font-semibold text-white hover:bg-[#166534] transition-colors"
                >
                  <span>WhatsApp</span>
                </a>
                <a
                  href={phoneHref}
                  className="inline-flex min-h-[30px] items-center justify-center gap-1 rounded-pill border border-hairline bg-white px-2 font-body text-[11px] font-semibold text-darkBrown hover:border-darkBrown transition-colors"
                >
                  <Phone className="h-3 w-3 shrink-0" />
                  <span>Call</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Draggable Animated Mascot Button with Click-Toggled Attire (Left) & Emotes (Orbit) */}
        {!(isMobile && isOpen) && (
          <div
            style={{ width: `${size}px`, height: `${size}px` }}
            className="relative flex items-center justify-center"
          >
            {/* Toggle button to open/close Faces & Emotes dock */}
            {!isDragging && !isOpen && !showOrbitControls && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setShowOrbitControls(true)}
                aria-label="Customize Buddy style & emotes"
                aria-expanded={false}
                title="Customize Buddy style & emotes"
                className="absolute -top-1 -right-1 z-30 inline-flex h-6 w-6 items-center justify-center rounded-full border border-pink-400 bg-white text-pink-700 shadow-sm transition-all duration-150 hover:bg-pink-50 hover:scale-110"
              >
                <Sparkles className="h-3 w-3" />
              </button>
            )}

            {/* 2-Line Click-Toggled Dock: Row 1 = 3 Faces (+ X), Row 2 = 6 Emotes — placed opposite speech bubble */}
            {!isDragging && !isOpen && showOrbitControls && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                style={{
                  left: `${Math.min(Math.max(12 - pos.x, size / 2 - 115), viewport.w - 242 - pos.x)}px`,
                  ...(openAbove ? { top: `${size + 8}px` } : { bottom: `${size + 8}px` }),
                }}
                className="absolute z-30 flex flex-col gap-1.5 rounded-2xl border border-pink-300 bg-warmWhite/95 backdrop-blur-sm p-1.5 shadow-[0_10px_24px_-6px_rgba(42,23,11,0.3)]"
              >
                {/* Line 1: 3 Faces together + Close (X) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1" role="group" aria-label="Buddy faces">
                    {CHARACTER_OPTIONS.map((charItem) => {
                      const active = character === charItem.id;
                      const Icon = charItem.Icon;
                      return (
                        <button
                          key={`char-${charItem.id}`}
                          type="button"
                          onClick={() => handleSelectCharacter(charItem.id)}
                          aria-label={charItem.label}
                          aria-pressed={active}
                          title={`Face: ${charItem.label}`}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border transition-all ${active
                              ? 'border-darkBrown bg-darkBrown text-primary scale-105'
                              : 'border-hairline bg-white text-darkBrown/80 hover:border-darkBrown hover:text-darkBrown'
                            }`}
                        >
                          <Icon className="h-3 w-3" />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOrbitControls(false)}
                    aria-label="Close Buddy styles & emotes"
                    title="Close"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-pink-400 bg-pink-600 text-white hover:bg-pink-700 transition-colors shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>

                {/* Line 2: 6 Emotes / Physical Gestures */}
                <div className="flex items-center gap-1 pt-1 border-t border-hairline/70" role="group" aria-label="Buddy gestures">
                  {EMOTE_OPTIONS.map((emoteItem) => {
                    const active = emote === emoteItem.id;
                    const Icon = emoteItem.Icon;
                    return (
                      <button
                        key={`emote-${emoteItem.id}`}
                        type="button"
                        onClick={() => handleTriggerEmote(emoteItem.id)}
                        aria-label={emoteItem.label}
                        aria-pressed={active}
                        title={`Gesture: ${emoteItem.label}`}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full border transition-all ${active
                            ? 'border-darkBrown bg-primary text-darkBrown scale-105'
                            : 'border-hairline bg-white text-darkBrown/80 hover:border-darkBrown hover:text-darkBrown'
                          }`}
                      >
                        <Icon className="h-3 w-3" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              aria-label={
                isOpen
                  ? 'Close Brew Buddy'
                  : 'Open Brew Buddy — Your Cafe Order Buddy (picks combos & deals for you, drag to move)'
              }
              title="Brew Buddy — Your Cafe Order Buddy (picks combos & deals)"
              aria-expanded={isOpen}
              style={{ width: `${size}px`, height: `${size}px` }}
              className={`group relative flex items-center justify-center touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-full ${isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
                } transition-transform duration-150`}
            >
              <span
                style={{
                  transform: `rotate(${swayAngle}deg)`,
                  transformOrigin: '50% 10%',
                  transition: isDragging
                    ? 'transform 90ms ease-out'
                    : 'transform 560ms cubic-bezier(0.22, 1.45, 0.36, 1)',
                }}
                className="inline-flex h-full w-full items-center justify-center"
              >
                <BrewBuddySvg emote={emote} character={character} isActive={isDragging || isOpen} />
              </span>
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function BuddyItemThumb({
  imageUrl,
  name,
  className = 'h-9 w-9 rounded-lg',
}: {
  imageUrl?: string | null;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = resolveAssetUrl(imageUrl);
  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center bg-pink-100 border border-pink-300/70 text-pink-700 shrink-0 ${className}`}
      >
        <Coffee className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover border border-pink-300/70 bg-white shrink-0 ${className}`}
    />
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
    <div className="rounded-faq border-2 border-pink-500/80 bg-pink-50/90 p-2.5 sm:p-3 space-y-1.5 sm:space-y-2 shadow-[0_0_20px_-4px_rgba(236,72,153,0.42)]">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-pill bg-red-100 border border-red-400/80 px-2 py-0.5 sm:px-2.5 font-body text-[11px] sm:text-xs font-bold text-red-700">
          {rec.badge}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="font-body text-xs sm:text-[13px] font-semibold text-pink-950">
            Rs. {rec.variant.price}
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label="New suggestion"
              title="Try another suggestion"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-pink-400 bg-white text-pink-800 hover:border-pink-600 transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2.5">
        <BuddyItemThumb
          imageUrl={rec.product.imageUrl}
          name={rec.product.name}
          className="h-10 w-10 rounded-xl"
        />
        <p className="font-body text-[13px] sm:text-sm font-semibold text-pink-950 leading-snug min-w-0">
          {rec.product.name}
          <span className="ml-1.5 font-normal text-[11px] sm:text-xs text-pink-900/75">
            ({rec.variant.name})
          </span>
        </p>
      </div>
      <p className="font-body text-xs sm:text-[13px] text-pink-950/85 leading-snug">{rec.pitch}</p>
      <button
        type="button"
        onClick={() => onAdd(rec)}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-pill bg-pink-600 py-1.5 sm:py-2 font-body text-xs sm:text-[13px] font-semibold text-white hover:bg-pink-700 transition-colors"
      >
        <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <span>Add to Cart</span>
      </button>
    </div>
  );
}
