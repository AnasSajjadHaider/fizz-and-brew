import type { WebsiteCategoryDTO, WebsiteProductDTO, WebsiteVariantDTO } from './api';
import type { CartItem } from '../context/CartContext';
import {
  DEFAULT_BUDDY_SALES_CONFIG,
  getTimeSlot,
  type BuddyMood,
  type BuddySalesConfig,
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
  fizz: ['fizz', 'mojito', 'soda', 'cooler', 'frappe', 'iced', 'lemonade', 'mint', 'peach', 'berry'],
  sweet: ['brownie', 'cake', 'cheesecake', 'cookie', 'waffle', 'donut', 'muffin', 'pastry', 'lotus', 'chocolate'],
  savory: ['sandwich', 'burger', 'wrap', 'panini', 'fries', 'pasta', 'chicken', 'croissant', 'toast'],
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

function getAvailableCatalog(categories: WebsiteCategoryDTO[]): CatalogEntry[] {
  if (!Array.isArray(categories) || categories.length === 0) return [];
  const entries: CatalogEntry[] = [];
  for (const cat of categories) {
    if (!Array.isArray(cat.products)) continue;
    for (const prod of cat.products) {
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

function toRecommendation(
  entry: CatalogEntry,
  badge: string,
  pitch: string,
  reasonTag: BuddyRecommendation['reasonTag']
): BuddyRecommendation {
  return {
    id: `${reasonTag}-${entry.product.id}-${entry.variant.id}`,
    product: entry.product,
    variant: entry.variant,
    categoryName: entry.categoryName,
    badge,
    pitch,
    reasonTag,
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
  priorityProductIds: string[] = []
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(categories);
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

export function getTimeAwareSuggestion(
  categories: WebsiteCategoryDTO[],
  hour = new Date().getHours(),
  _config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(categories);
  if (catalog.length === 0) return null;

  const slot = getTimeSlot(hour);
  const rule = TIME_PITCH_MAP[slot];
  const matches = matchByKeywords(catalog, rule.keywords);
  const chosen = matches[0] ?? catalog[0];

  return toRecommendation(chosen, rule.badge, rule.pitch(chosen.product.name), 'time');
}

export function getMostDemandingSuggestions(
  categories: WebsiteCategoryDTO[],
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  limit = 3,
  seed = 0,
  priorityProductIds: string[] = []
): BuddyRecommendation[] {
  const catalog = getAvailableCatalog(categories);
  if (catalog.length === 0) return [];

  const idSet = new Set(priorityProductIds);
  const idMatches = idSet.size > 0 ? catalog.filter((c) => idSet.has(c.product.id)) : [];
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
  limit = 2
): BuddyRecommendation[] {
  const catalog = getAvailableCatalog(categories);
  if (catalog.length === 0) return [];

  const matches = matchByKeywords(catalog, MOOD_KEYWORDS[mood]);
  const pool = matches.length > 0 ? matches : catalog;

  return pool.slice(0, limit).map((entry) =>
    toRecommendation(
      entry,
      `${mood.charAt(0).toUpperCase() + mood.slice(1)} Match`,
      `Matches your ${mood} mood perfectly — ${entry.product.name} (${entry.variant.name}).`,
      'mood'
    )
  );
}

export function getSurpriseSuggestion(
  categories: WebsiteCategoryDTO[],
  seed = Math.floor(Math.random() * 1000)
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(categories);
  if (catalog.length === 0) return null;

  const chosen = catalog[Math.abs(seed) % catalog.length];
  return toRecommendation(
    chosen,
    "Buddy's Surprise",
    `Trust me on this one — ${chosen.product.name} will make your day!`,
    'surprise'
  );
}

export function getCartUpsellSuggestion(
  categories: WebsiteCategoryDTO[],
  cartItems: CartItem[],
  subtotal: number,
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG
): BuddyRecommendation | null {
  const catalog = getAvailableCatalog(categories);
  if (catalog.length === 0 || cartItems.length === 0) return null;

  const inCartIds = new Set(cartItems.map((item) => item.productId));
  const cartText = cartItems.map((i) => i.productName.toLowerCase()).join(' ');

  const hasDrink = config.drinkKeywords.some((kw) => cartText.includes(kw));
  const hasDessert = config.dessertKeywords.some((kw) => cartText.includes(kw));

  if (hasDrink && !hasDessert) {
    const desserts = matchByKeywords(catalog, config.dessertKeywords, inCartIds);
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
    const drinks = matchByKeywords(catalog, config.drinkKeywords, inCartIds);
    if (drinks[0]) {
      return toRecommendation(
        drinks[0],
        'Complete Your Order',
        `Add a chilled ${drinks[0].product.name} to complete your meal (+Rs. ${drinks[0].variant.price})!`,
        'upsell'
      );
    }
  }

  const remaining = catalog.filter((c) => !inCartIds.has(c.product.id));
  if (remaining.length === 0) return null;

  const target = remaining[0];
  const thresholdDiff = Math.max(0, config.upsellThresholdRs - subtotal);
  const pitch =
    thresholdDiff > 0 && thresholdDiff <= target.variant.price + 300
      ? `Just Rs. ${thresholdDiff} away from a feast! Add ${target.product.name} now.`
      : `Psst! Guests who ordered this also loved ${target.product.name}.`;

  return toRecommendation(target, 'Smart Add-On', pitch, 'upsell');
}

export function buildGroupPlan(
  categories: WebsiteCategoryDTO[],
  peopleCount: number,
  config: BuddySalesConfig = DEFAULT_BUDDY_SALES_CONFIG,
  variantSeed = 0
): BuddyGroupPlan | null {
  const catalog = getAvailableCatalog(categories);
  if (catalog.length === 0) return null;

  const safePeople = Math.max(1, Math.min(8, Math.floor(peopleCount)));
  const combo =
    config.comboBoxes.find((b) => safePeople >= b.minPeople && safePeople <= b.maxPeople) ??
    config.comboBoxes[config.comboBoxes.length - 1];

  const desiredCount = Math.min(Math.max(safePeople, 2), Math.min(4, catalog.length));
  const drinks = matchByKeywords(catalog, config.drinkKeywords);
  const sweets = matchByKeywords(catalog, config.dessertKeywords);
  const keywordMatches = combo ? matchByKeywords(catalog, combo.itemKeywords) : [];

  const seed = Math.abs(Math.floor(variantSeed));
  const picked: CatalogEntry[] = [];
  const pickedIds = new Set<string>();

  const pickFromPool = (pool: CatalogEntry[], shift: number) => {
    if (pool.length === 0) return;
    const start = (seed + shift) % pool.length;
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(start + i) % pool.length];
      if (!pickedIds.has(candidate.product.id)) {
        pickedIds.add(candidate.product.id);
        picked.push(candidate);
        return;
      }
    }
  };

  // Guarantee at least one beverage + one sweet treat (cookie/cake/ice cream) when available
  pickFromPool(drinks, 0);
  pickFromPool(sweets, 0);

  const fallbackPool = [
    ...keywordMatches,
    ...catalog.filter((c) => !keywordMatches.some((m) => m.product.id === c.product.id)),
  ];
  for (let shift = 0; picked.length < desiredCount && shift < fallbackPool.length; shift++) {
    pickFromPool(fallbackPool, shift);
  }

  const items = picked.slice(0, desiredCount).map((entry) =>
    toRecommendation(
      entry,
      `For ${safePeople}`,
      `Picked for your group of ${safePeople}!`,
      'spotlight'
    )
  );

  const totalPrice = items.reduce((sum, item) => sum + item.variant.price, 0);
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

