import type { WebsiteCategoryDTO, WebsiteProductDTO, WebsiteVariantDTO } from './api';
import type { CartItem } from '../context/CartContext';
import {
  DEFAULT_BUDDY_SALES_CONFIG,
  OBJECTION_FILTERS,
  PAIRING_MATRIX,
  getTimeSlot,
  type BuddyMood,
  type BuddyObjectionFilter,
  type BuddySalesConfig,
  type BuddyTonePreset,
  type PairingCategoryKey,
  type TimeSlot,
} from './buddySalesConfig';

export interface BuddyRecommendation {
  id: string;
  product: WebsiteProductDTO;
  variant: WebsiteVariantDTO;
  categoryName: string;
  badge: string;
  pitch: string;
  reasonTag: 'spotlight' | 'demanding' | 'upsell' | 'mood' | 'time' | 'surprise';
  quantity?: number;
}

export interface VariantUpgradePitch {
  nextVariant: WebsiteVariantDTO;
  delta: number;
  pitch: string;
}

export interface BuddyPrioritySignals {
  highMarginIds?: string[];
  clearanceIds?: string[];
  clearanceBadgeText?: string;
  bestsellerIds?: string[];
  spotlightIds?: string[];
  upsellProductIds?: string[];
  excludeProductIds?: Iterable<string>;
  excludedCategoryIds?: Iterable<string>;
  tonePreset?: BuddyTonePreset;
}

export interface BuddyEngineFilterOpts {
  excludedCategoryIds?: Iterable<string>;
  excludedProductIds?: Iterable<string>;
  overrideProductIds?: string[];
  strictPriorityOnly?: boolean;
  seed?: number;
}

export interface BuddyGroupPlan {
  peopleCount: number;
  title: string;
  pitch: string;
  items: BuddyRecommendation[];
  totalPrice: number;
  perPersonPrice: number;
  savingsLabel: string;
}

export interface BuddyAttributionStats {
  itemsAdded: number;
  attributedRevenue: number;
}

interface CatalogEntry {
  categoryName: string;
  product: WebsiteProductDTO;
  variant: WebsiteVariantDTO;
  searchText: string;
}

const ATTRIBUTION_STORAGE_KEY = 'fizz_brew_buddy_attribution_v1';

const MOOD_KEYWORDS: Record<BuddyMood, string[]> = {
  coffee: ['espresso', 'latte', 'cappuccino', 'americano', 'mocha', 'coffee', 'brew', 'macchiato'],
  fizz: ['fizz', 'mojito', 'soda', 'cooler', 'mocktail', 'lemonade', 'spritzer'],
  sweet: ['brownie', 'cake', 'cheesecake', 'cookie', 'waffle', 'donut', 'muffin', 'pastry', 'lotus', 'chocolate'],
  savory: ['sandwich', 'burger', 'wrap', 'panini', 'fries', 'pasta', 'chicken', 'croissant', 'toast'],
};

const MOOD_EXCLUDE_KEYWORDS: Partial<Record<BuddyMood, string[]>> = {
  fizz: ['espresso', 'coffee', 'latte', 'cappuccino', 'americano', 'mocha', 'macchiato', 'frappe'],
};

const TIME_PITCH_MAP: Record<TimeSlot, { badge: string; keywords: string[]; pitch: (name: string) => string }> = {
  morning: {
    badge: 'Morning Boost',
    keywords: ['espresso', 'americano', 'cappuccino', 'latte', 'croissant'],
    pitch: (name) => `Kickstart your morning with a freshly pulled ${name}!`,
  },
  afternoon: {
    badge: 'Beat the Heat',
    keywords: ['iced', 'mojito', 'fizz', 'frappe', 'cooler'],
    pitch: (name) => `Stay cool this afternoon — our ${name} is crisp and refreshing!`,
  },
  evening: {
    badge: 'Evening Favorite',
    keywords: ['spanish', 'latte', 'sandwich', 'brownie', 'frappe'],
    pitch: (name) => `Golden hour calls for ${name} — one of our top evening picks!`,
  },
  latenight: {
    badge: 'Late-Night Craving',
    keywords: ['brownie', 'cheesecake', 'latte', 'mocha', 'sandwich'],
    pitch: (name) => `Open till 3 AM! Satisfy your late-night craving with ${name}.`,
  },
};

export function pickDefaultVariant(product: WebsiteProductDTO): WebsiteVariantDTO | null {
  if (!product.isAvailable || !Array.isArray(product.variants)) return null;
  const available = product.variants.filter((v) => v.isAvailable);
  if (available.length === 0) return null;
  return available.find((v) => v.isDefault) ?? available[0];
}

function toExcludeSet(excludeProductIds?: Iterable<string>): Set<string> {
  return excludeProductIds ? new Set(excludeProductIds) : new Set<string>();
}

function mergeExcludeIds(
  a?: Iterable<string>,
  b?: Iterable<string>
): Set<string> {
  const set = new Set<string>();
  if (a) for (const id of a) set.add(id);
  if (b) for (const id of b) set.add(id);
  return set;
}

function getAvailableCatalog(
  categories: WebsiteCategoryDTO[],
  excludeProductIds?: Iterable<string>,
  excludedCategoryIds?: Iterable<string>
): CatalogEntry[] {
  if (!Array.isArray(categories) || categories.length === 0) return [];
  const excludedProds = toExcludeSet(excludeProductIds);
  const excludedCats = toExcludeSet(excludedCategoryIds);
  const entries: CatalogEntry[] = [];
  for (const cat of categories) {
    if (excludedCats.has(cat.id)) continue;
    if (!Array.isArray(cat.products)) continue;
    for (const prod of cat.products) {
      if (excludedProds.has(prod.id)) continue;
      const variant = pickDefaultVariant(prod);
      if (!variant) continue;
      entries.push({
        categoryName: cat.name,
        product: prod,
        variant,
        searchText: `${prod.name} ${cat.name} ${prod.description ?? ''}`.toLowerCase(),
      });
    }
  }
  return entries;
}

/**
 * Returns a size-upgrade pitch when a higher-priced available variant exists for the product.
 */
export function getVariantUpgradePitch(
  product: WebsiteProductDTO,
  currentVariant: WebsiteVariantDTO
): VariantUpgradePitch | null {
  if (!product.isAvailable || !Array.isArray(product.variants)) return null;
  const higherVariants = product.variants
    .filter((v) => v.isAvailable && v.id !== currentVariant.id && v.price > currentVariant.price)
    .sort((a, b) => a.price - b.price);

  const nextVariant = higherVariants[0];
  if (!nextVariant) return null;

  const delta = Math.round(nextVariant.price - currentVariant.price);
  if (delta <= 0) return null;

  return {
    nextVariant,
    delta,
    pitch: `Upgrade to ${nextVariant.name} for just +Rs. ${delta}!`,
  };
}

function toRecommendation(
  entry: CatalogEntry,
  badge: string,
  pitch: string,
  reasonTag: BuddyRecommendation['reasonTag'],
  quantity = 1
): BuddyRecommendation {
  return {
    id: `${reasonTag}-${entry.product.id}-${entry.variant.id}`,
    product: entry.product,
    variant: entry.variant,
    categoryName: entry.categoryName,
    badge,
    pitch,
    reasonTag,
    quantity,
  };
}

function matchByKeywords(
  catalog: CatalogEntry[],
  keywords: string[],
  excludeProductIds?: Set<string>
): CatalogEntry[] {
  const matched: CatalogEntry[] = [];
  const seen = new Set<string>();
  for (const kw of keywords) {
    const clean = kw.trim().toLowerCase();
    if (!clean) continue;
    for (const entry of catalog) {
      if (seen.has(entry.product.id)) continue;
      if (excludeProductIds?.has(entry.product.id)) continue;
      if (entry.searchText.includes(clean)) {
        seen.add(entry.product.id);
        matched.push(entry);
      }
    }
  }
  return matched;
}

export function getSpotlightSuggestion(
  categories: WebsiteCategoryDTO[],
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  seed = 0,
  priorityProductIds: string[] = [],
  excludeProductIds?: Iterable<string>,
  excludedCategoryIds?: Iterable<string>
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(categories, excludeProductIds, excludedCategoryIds);
  if (catalog.length === 0) return null;

  const idSet = new Set(priorityProductIds);
  const idMatches = idSet.size > 0 ? catalog.filter((c) => idSet.has(c.product.id)) : [];
  const matches = idMatches.length > 0 ? idMatches : matchByKeywords(catalog, config.spotlightKeywords);
  const pool = matches.length > 0 ? matches : catalog;
  const idx = Math.abs(Math.floor(seed)) % pool.length;
  const chosen = pool[idx];

  return toRecommendation(
    chosen,
    "Barista's Pick",
    `I have a suggestion! Our ${chosen.product.name} is freshly crafted and a total crowd-pleaser.`,
    'spotlight'
  );
}

/**
 * Picks a spotlight recommendation following admin/DB priority:
 * highMargin -> clearance (with badge) -> bestseller -> spotlight -> keyword fallback.
 */
export function getPrioritizedSpotlight(
  categories: WebsiteCategoryDTO[],
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  seed = 0,
  signals: BuddyPrioritySignals = {}
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(
    categories,
    signals.excludeProductIds,
    signals.excludedCategoryIds
  );
  if (catalog.length === 0) return null;

  const tiers: Array<{ ids: string[]; badge: string; pitch: (name: string) => string }> = [
    {
      ids: signals.highMarginIds ?? [],
      badge: "Barista's Top Pick",
      pitch: (name) => `Handcrafted favorite! Our ${name} is an absolute must-try today.`,
    },
    {
      ids: signals.clearanceIds ?? [],
      badge: signals.clearanceBadgeText?.trim() || 'Fresh Batch Special',
      pitch: (name) => `Freshly made & limited today — grab ${name} while it's hot!`,
    },
    {
      ids: signals.bestsellerIds ?? [],
      badge: 'Guest Bestseller',
      pitch: (name) => `One of our #1 bestsellers this month — try ${name}!`,
    },
    {
      ids: signals.spotlightIds ?? [],
      badge: "Barista's Pick",
      pitch: (name) => `I have a suggestion! Our ${name} is freshly crafted and a total crowd-pleaser.`,
    },
  ];

  for (const tier of tiers) {
    if (tier.ids.length === 0) continue;
    const idSet = new Set(tier.ids);
    const matches = catalog.filter((c) => idSet.has(c.product.id));
    if (matches.length > 0) {
      const chosen = matches[Math.abs(Math.floor(seed)) % matches.length];
      return toRecommendation(chosen, tier.badge, tier.pitch(chosen.product.name), 'spotlight');
    }
  }

  return getSpotlightSuggestion(
    categories,
    config,
    seed,
    [],
    signals.excludeProductIds,
    signals.excludedCategoryIds
  );
}

export function getTimeAwareSuggestion(
  categories: WebsiteCategoryDTO[],
  hour = new Date().getHours(),
  _config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  excludeProductIds?: Iterable<string>,
  opts?: BuddyEngineFilterOpts
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(
    categories,
    mergeExcludeIds(excludeProductIds, opts?.excludedProductIds),
    opts?.excludedCategoryIds
  );
  if (catalog.length === 0) return null;

  const slot = getTimeSlot(hour);
  const rule = TIME_PITCH_MAP[slot];

  if (opts?.overrideProductIds && opts.overrideProductIds.length > 0) {
    const overrideSet = new Set(opts.overrideProductIds);
    const overrideMatches = catalog.filter((c) => overrideSet.has(c.product.id));
    if (overrideMatches.length > 0) {
      const idx = Math.abs(Math.floor(opts.seed ?? 0)) % overrideMatches.length;
      const chosen = overrideMatches[idx];
      return toRecommendation(chosen, rule.badge, rule.pitch(chosen.product.name), 'time');
    }
  }

  const matches = matchByKeywords(catalog, rule.keywords);
  const chosen = matches[0] ?? catalog[0];

  return toRecommendation(chosen, rule.badge, rule.pitch(chosen.product.name), 'time');
}

export function getMostDemandingSuggestions(
  categories: WebsiteCategoryDTO[],
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  limit = 3,
  seed = 0,
  priorityProductIds: string[] = [],
  excludeProductIds?: Iterable<string>,
  opts?: BuddyEngineFilterOpts
): BuddyRecommendation[] {
  const catalog = getAvailableCatalog(
    categories,
    mergeExcludeIds(excludeProductIds, opts?.excludedProductIds),
    opts?.excludedCategoryIds
  );
  if (catalog.length === 0) return [];

  const idSet = new Set(priorityProductIds);
  const idMatches = idSet.size > 0 ? catalog.filter((c) => idSet.has(c.product.id)) : [];
  if (opts?.strictPriorityOnly && idMatches.length > 0) {
    const offset = Math.abs(Math.floor(seed)) % idMatches.length;
    const rotated = [...idMatches.slice(offset), ...idMatches.slice(0, offset)];
    return rotated.slice(0, limit).map((entry, idx) =>
      toRecommendation(
        entry,
        idx === 0 ? 'Most Demanding' : 'Trending Now',
        `Guests can't stop ordering ${entry.product.name} right now!`,
        'demanding'
      )
    );
  }

  const matches =
    idMatches.length > 0 ? idMatches : matchByKeywords(catalog, config.mostDemandingKeywords);
  const pool = [...matches, ...catalog.filter((c) => !matches.some((m) => m.product.id === c.product.id))];
  const offset = pool.length > 0 ? Math.abs(Math.floor(seed)) % pool.length : 0;
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];

  return rotated.slice(0, limit).map((entry, idx) =>
    toRecommendation(
      entry,
      idx === 0 ? 'Most Demanding' : 'Trending Now',
      `Guests can't stop ordering ${entry.product.name} right now!`,
      'demanding'
    )
  );
}

export function getMoodRecommendations(
  categories: WebsiteCategoryDTO[],
  mood: BuddyMood,
  limit = 2,
  excludeProductIds?: Iterable<string>,
  opts?: BuddyEngineFilterOpts
): BuddyRecommendation[] {
  const catalog = getAvailableCatalog(
    categories,
    mergeExcludeIds(excludeProductIds, opts?.excludedProductIds),
    opts?.excludedCategoryIds
  );
  if (catalog.length === 0) return [];

  const moodLabel = `${mood.charAt(0).toUpperCase() + mood.slice(1)} Match`;

  if (opts?.overrideProductIds && opts.overrideProductIds.length > 0) {
    const overrideSet = new Set(opts.overrideProductIds);
    const overrideMatches = catalog.filter((c) => overrideSet.has(c.product.id));
    if (overrideMatches.length > 0) {
      return overrideMatches.slice(0, limit).map((entry) =>
        toRecommendation(
          entry,
          moodLabel,
          `Matches your ${mood} mood perfectly — ${entry.product.name} (${entry.variant.name}).`,
          'mood'
        )
      );
    }
  }

  const excludeKws = MOOD_EXCLUDE_KEYWORDS[mood] ?? [];
  const safeCatalog =
    excludeKws.length > 0
      ? catalog.filter((entry) => !excludeKws.some((kw) => entry.searchText.includes(kw)))
      : catalog;

  const matches = matchByKeywords(safeCatalog, MOOD_KEYWORDS[mood]);
  const pool = matches.length > 0 ? matches : safeCatalog;

  return pool.slice(0, limit).map((entry) =>
    toRecommendation(
      entry,
      moodLabel,
      `Matches your ${mood} mood perfectly — ${entry.product.name} (${entry.variant.name}).`,
      'mood'
    )
  );
}

export function getSurpriseSuggestion(
  categories: WebsiteCategoryDTO[],
  seed = Math.floor(Math.random() * 1000),
  excludeProductIds?: Iterable<string>,
  opts?: BuddyEngineFilterOpts
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(
    categories,
    mergeExcludeIds(excludeProductIds, opts?.excludedProductIds),
    opts?.excludedCategoryIds
  );
  if (catalog.length === 0) return null;

  const chosen = catalog[Math.abs(seed) % catalog.length];
  return toRecommendation(
    chosen,
    "Buddy's Surprise",
    `Trust me on this one — ${chosen.product.name} will make your day!`,
    'surprise'
  );
}

export function getObjectionFilteredRecommendations(
  categories: WebsiteCategoryDTO[],
  filter: BuddyObjectionFilter,
  limit = 3,
  excludeProductIds?: Iterable<string>,
  opts?: BuddyEngineFilterOpts
): BuddyRecommendation[] {
  const catalog = getAvailableCatalog(
    categories,
    mergeExcludeIds(excludeProductIds, opts?.excludedProductIds),
    opts?.excludedCategoryIds
  );
  if (catalog.length === 0) return [];

  const rule = OBJECTION_FILTERS.find((f) => f.id === filter);
  if (!rule) return [];

  if (opts?.overrideProductIds && opts.overrideProductIds.length > 0) {
    const overrideSet = new Set(opts.overrideProductIds);
    const overrideMatches = catalog.filter((c) => overrideSet.has(c.product.id));
    if (overrideMatches.length > 0) {
      return overrideMatches.slice(0, limit).map((entry) =>
        toRecommendation(
          entry,
          rule.label,
          `${entry.product.name} (${entry.variant.name}) — ${rule.label.toLowerCase()} pick!`,
          'mood'
        )
      );
    }
  }

  const filtered = catalog.filter((entry) => {
    if (rule.maxPrice !== undefined && entry.variant.price > rule.maxPrice) {
      return false;
    }
    if (
      rule.excludeKeywords &&
      rule.excludeKeywords.some((kw) => entry.searchText.includes(kw))
    ) {
      return false;
    }
    return true;
  });

  const sorted =
    rule.maxPrice !== undefined
      ? [...filtered].sort((a, b) => a.variant.price - b.variant.price)
      : filtered;

  return sorted.slice(0, limit).map((entry) =>
    toRecommendation(
      entry,
      rule.label,
      `${entry.product.name} (${entry.variant.name}) — ${rule.label.toLowerCase()} pick!`,
      'mood'
    )
  );
}

function rankByPriority(entries: CatalogEntry[], signals?: BuddyPrioritySignals): CatalogEntry[] {
  if (!signals) return entries;
  const highMargin = new Set(signals.highMarginIds ?? []);
  const clearance = new Set(signals.clearanceIds ?? []);
  const bestseller = new Set(signals.bestsellerIds ?? []);

  const score = (e: CatalogEntry) => {
    if (highMargin.has(e.product.id)) return 3;
    if (clearance.has(e.product.id)) return 2;
    if (bestseller.has(e.product.id)) return 1;
    return 0;
  };

  return [...entries].sort((a, b) => score(b) - score(a));
}

export function getPairingsForCart(
  categories: WebsiteCategoryDTO[],
  cartItems: CartItem[],
  opts?: BuddyPrioritySignals & { limit?: number }
): BuddyRecommendation[] {
  const limit = opts?.limit ?? 2;
  const inCartIds = new Set(cartItems.map((i) => i.productId));
  if (opts?.excludeProductIds) {
    for (const id of opts.excludeProductIds) inCartIds.add(id);
  }

  const catalog = getAvailableCatalog(categories, inCartIds, opts?.excludedCategoryIds);
  if (catalog.length === 0 || cartItems.length === 0) return [];

  if (opts?.upsellProductIds && opts.upsellProductIds.length > 0) {
    const upsellSet = new Set(opts.upsellProductIds);
    const adminUpsells = rankByPriority(
      catalog.filter((c) => upsellSet.has(c.product.id)),
      opts
    );
    if (adminUpsells.length > 0) {
      return adminUpsells.slice(0, limit).map((entry) =>
        toRecommendation(
          entry,
          'Barista Pairing',
          `Pairs great with your order — add ${entry.product.name} (+Rs. ${entry.variant.price})!`,
          'upsell'
        )
      );
    }
  }

  const cartText = cartItems.map((i) => i.productName.toLowerCase()).join(' ');
  const results: BuddyRecommendation[] = [];
  const usedIds = new Set<string>();

  const keys = Object.keys(PAIRING_MATRIX) as PairingCategoryKey[];
  for (const key of keys) {
    if (results.length >= limit) break;
    const rule = PAIRING_MATRIX[key];
    const triggered = rule.triggerKeywords.some((kw) => cartText.includes(kw));
    if (!triggered) continue;

    const candidates = rankByPriority(
      matchByKeywords(catalog, rule.pairKeywords, usedIds),
      opts
    );
    for (const entry of candidates) {
      if (results.length >= limit) break;
      if (usedIds.has(entry.product.id)) continue;
      usedIds.add(entry.product.id);
      const isClearance = opts?.clearanceIds?.includes(entry.product.id);
      const badge = isClearance
        ? opts?.clearanceBadgeText?.trim() || rule.badge
        : rule.badge;
      results.push(
        toRecommendation(
          entry,
          badge,
          rule.pitch(entry.product.name, entry.variant.price),
          'upsell'
        )
      );
    }
  }

  if (results.length < limit) {
    const remaining = rankByPriority(
      catalog.filter((c) => !usedIds.has(c.product.id)),
      opts
    );
    for (const entry of remaining) {
      if (results.length >= limit) break;
      usedIds.add(entry.product.id);
      results.push(
        toRecommendation(
          entry,
          'Pair It With',
          `Guests who ordered this also loved ${entry.product.name} (+Rs. ${entry.variant.price}).`,
          'upsell'
        )
      );
    }
  }

  return results;
}

export function getCartUpsellSuggestion(
  categories: WebsiteCategoryDTO[],
  cartItems: CartItem[],
  subtotal: number,
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  opts?: BuddyPrioritySignals & { freeDeliveryThresholdRs?: number }
): BuddyRecommendation | null {
  const inCartIds = mergeExcludeIds(
    cartItems.map((item) => item.productId),
    opts?.excludeProductIds
  );
  const catalog = getAvailableCatalog(categories, inCartIds, opts?.excludedCategoryIds);
  if (catalog.length === 0 || cartItems.length === 0) return null;

  if (opts?.upsellProductIds && opts.upsellProductIds.length > 0) {
    const upsellSet = new Set(opts.upsellProductIds);
    const adminUpsells = rankByPriority(
      catalog.filter((c) => upsellSet.has(c.product.id)),
      opts
    );
    if (adminUpsells[0]) {
      return toRecommendation(
        adminUpsells[0],
        'Barista Pairing',
        `Complete your order with ${adminUpsells[0].product.name} (+Rs. ${adminUpsells[0].variant.price})!`,
        'upsell'
      );
    }
  }

  const freeDeliveryTarget =
    opts?.freeDeliveryThresholdRs && opts.freeDeliveryThresholdRs > 0
      ? opts.freeDeliveryThresholdRs
      : config.freeDeliveryThresholdRs && config.freeDeliveryThresholdRs > 0
        ? config.freeDeliveryThresholdRs
        : 0;
  const targetThreshold = freeDeliveryTarget > 0 ? freeDeliveryTarget : config.upsellThresholdRs;
  const thresholdDiff = Math.max(0, targetThreshold - subtotal);

  // Smart gap-fill when user is close to unlocking Free Delivery
  if (freeDeliveryTarget > 0 && thresholdDiff > 0) {
    const gapFillers = catalog
      .filter((c) => c.variant.price >= thresholdDiff)
      .sort((a, b) => a.variant.price - b.variant.price);
    if (gapFillers[0]) {
      const target = gapFillers[0];
      return toRecommendation(
        target,
        'Unlock Free Delivery',
        `Add ${target.product.name} (+Rs. ${target.variant.price}) to unlock FREE delivery!`,
        'upsell'
      );
    }
  }

  const cartText = cartItems.map((i) => i.productName.toLowerCase()).join(' ');
  const hasDrink = config.drinkKeywords.some((kw) => cartText.includes(kw));
  const hasDessert = config.dessertKeywords.some((kw) => cartText.includes(kw));

  if (hasDrink && !hasDessert) {
    const desserts = rankByPriority(matchByKeywords(catalog, config.dessertKeywords), opts);
    if (desserts[0]) {
      return toRecommendation(
        desserts[0],
        'Perfect Pairing',
        `Your drink deserves company! Pair it with ${desserts[0].product.name} for +Rs. ${desserts[0].variant.price}.`,
        'upsell'
      );
    }
  }

  if (!hasDrink) {
    const drinks = rankByPriority(matchByKeywords(catalog, config.drinkKeywords), opts);
    if (drinks[0]) {
      return toRecommendation(
        drinks[0],
        'Complete Your Order',
        `Add a chilled ${drinks[0].product.name} to complete your meal (+Rs. ${drinks[0].variant.price})!`,
        'upsell'
      );
    }
  }

  const matrixPairings = getPairingsForCart(categories, cartItems, { ...opts, limit: 1 });
  if (matrixPairings[0]) {
    return matrixPairings[0];
  }

  const remaining = rankByPriority(catalog, opts);
  if (remaining.length === 0) return null;

  const target = remaining[0];
  const pitch =
    thresholdDiff > 0 && thresholdDiff <= target.variant.price + 300
      ? `Just Rs. ${thresholdDiff} away from a feast! Add ${target.product.name} now.`
      : `Psst! Guests who ordered this also loved ${target.product.name}.`;

  return toRecommendation(target, 'Smart Add-On', pitch, 'upsell');
}

export interface BuddyGroupPlanCounts {
  solo?: { drinks?: number; treats?: number };
  duo?: { drinks?: number; treats?: number };
  squad?: { drinks?: number; treats?: number };
  party?: { drinks?: number; treats?: number };
}

export interface BuddyGroupPlanOpts {
  excludedCategoryIds?: Iterable<string>;
  excludedProductIds?: Iterable<string>;
  groupDrinkProductIds?: string[];
  groupTreatProductIds?: string[];
  groupPlanCounts?: BuddyGroupPlanCounts;
}

export function buildGroupPlan(
  categories: WebsiteCategoryDTO[],
  peopleCount: number,
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  variantSeed = 0,
  excludeProductIds?: Iterable<string>,
  opts?: BuddyGroupPlanOpts
): BuddyGroupPlan | null {
  const catalog = getAvailableCatalog(
    categories,
    mergeExcludeIds(excludeProductIds, opts?.excludedProductIds),
    opts?.excludedCategoryIds
  );
  if (catalog.length === 0) return null;

  const safePeople = Math.max(1, Math.min(8, Math.floor(peopleCount)));
  const combo =
    config.comboBoxes.find((b) => safePeople >= b.minPeople && safePeople <= b.maxPeople) ??
    config.comboBoxes[config.comboBoxes.length - 1];

  const customDrinkSet = new Set(opts?.groupDrinkProductIds ?? []);
  const customDrinks =
    customDrinkSet.size > 0 ? catalog.filter((c) => customDrinkSet.has(c.product.id)) : [];
  const drinks =
    customDrinks.length > 0 ? customDrinks : matchByKeywords(catalog, config.drinkKeywords);

  const customTreatSet = new Set(opts?.groupTreatProductIds ?? []);
  const customTreats =
    customTreatSet.size > 0 ? catalog.filter((c) => customTreatSet.has(c.product.id)) : [];
  const sweets =
    customTreats.length > 0 ? customTreats : matchByKeywords(catalog, config.dessertKeywords);

  const keywordMatches = combo ? matchByKeywords(catalog, combo.itemKeywords) : [];

  const seed = Math.abs(Math.floor(variantSeed));
  const picked: Array<{ entry: CatalogEntry; quantity: number }> = [];
  const pickedIds = new Set<string>();

  const pickUniqueFromPool = (pool: CatalogEntry[], shift: number, quantity = 1): boolean => {
    if (pool.length === 0) return false;
    const start = (seed + shift) % pool.length;
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(start + i) % pool.length];
      if (!pickedIds.has(candidate.product.id)) {
        pickedIds.add(candidate.product.id);
        picked.push({ entry: candidate, quantity });
        return true;
      }
    }
    return false;
  };

  const tierKey =
    safePeople === 1 ? 'solo' : safePeople === 2 ? 'duo' : safePeople <= 4 ? 'squad' : 'party';
  const tierRule = opts?.groupPlanCounts?.[tierKey];
  const targetDrinkQty =
    typeof tierRule?.drinks === 'number' && tierRule.drinks >= 0 ? tierRule.drinks : safePeople;
  const defaultTreatQty = safePeople >= 3 ? 2 : 1;
  const targetTreatQty =
    typeof tierRule?.treats === 'number' && tierRule.treats >= 0
      ? tierRule.treats
      : defaultTreatQty;

  // Scale drinks to match targetDrinkQty (distributed across distinct available drinks)
  const maxDistinctDrinks =
    targetDrinkQty > 0 ? Math.min(targetDrinkQty, Math.min(3, drinks.length)) : 0;
  if (maxDistinctDrinks > 0) {
    const baseQty = Math.floor(targetDrinkQty / maxDistinctDrinks);
    let remainder = targetDrinkQty % maxDistinctDrinks;
    for (let d = 0; d < maxDistinctDrinks; d++) {
      const qty = baseQty + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      pickUniqueFromPool(drinks, d, qty);
    }
  }

  // Scale treats to match targetTreatQty (distributed across distinct available treats)
  const maxDistinctTreats =
    targetTreatQty > 0 ? Math.min(targetTreatQty, Math.min(3, sweets.length)) : 0;
  if (maxDistinctTreats > 0) {
    const baseQty = Math.floor(targetTreatQty / maxDistinctTreats);
    let remainder = targetTreatQty % maxDistinctTreats;
    for (let t = 0; t < maxDistinctTreats; t++) {
      const qty = baseQty + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      pickUniqueFromPool(sweets, t, qty);
    }
  }

  // Fallback if catalog has neither drinks nor sweets
  if (picked.length === 0) {
    const fallbackPool = [
      ...keywordMatches,
      ...catalog.filter((c) => !keywordMatches.some((m) => m.product.id === c.product.id)),
    ];
    const targetFallback = Math.min(Math.max(safePeople, 2), fallbackPool.length);
    for (let shift = 0; picked.length < targetFallback && shift < fallbackPool.length; shift++) {
      pickUniqueFromPool(fallbackPool, shift, 1);
    }
  }

  const items = picked.map(({ entry, quantity }) =>
    toRecommendation(
      entry,
      `For ${safePeople}`,
      `Picked for your group of ${safePeople}!`,
      'spotlight',
      quantity
    )
  );

  const totalPrice = items.reduce((sum, item) => sum + item.variant.price * (item.quantity ?? 1), 0);
  const perPersonPrice = Math.round(totalPrice / safePeople);

  return {
    peopleCount: safePeople,
    title: combo?.title ?? `Group Feast for ${safePeople}`,
    pitch: `Our buddies huddled up! Best picks for ${safePeople} — only Rs. ${perPersonPrice.toLocaleString('en-PK')} per person.`,
    items,
    totalPrice,
    perPersonPrice,
    savingsLabel: combo?.discountLabel ?? `Only Rs. ${perPersonPrice}/person`,
  };
}

export function readBuddyAttribution(): BuddyAttributionStats {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { itemsAdded: 0, attributedRevenue: 0 };
  }
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return { itemsAdded: 0, attributedRevenue: 0 };
    const parsed = JSON.parse(raw) as Partial<BuddyAttributionStats>;
    return {
      itemsAdded: typeof parsed.itemsAdded === 'number' ? parsed.itemsAdded : 0,
      attributedRevenue: typeof parsed.attributedRevenue === 'number' ? parsed.attributedRevenue : 0,
    };
  } catch {
    return { itemsAdded: 0, attributedRevenue: 0 };
  }
}

export function recordBuddyConversion(price: number): BuddyAttributionStats {
  const current = readBuddyAttribution();
  const next: BuddyAttributionStats = {
    itemsAdded: current.itemsAdded + 1,
    attributedRevenue: current.attributedRevenue + Math.max(0, Math.round(price)),
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

