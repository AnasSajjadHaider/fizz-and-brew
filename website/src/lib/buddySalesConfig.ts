export type BuddyMood = 'coffee' | 'fizz' | 'sweet' | 'savory';

export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'latenight';

export type BuddyTonePreset = 'FRIENDLY' | 'CONCISE' | 'PLAYFUL' | 'PREMIUM';

export type BuddyObjectionFilter = 'under500' | 'notTooSweet' | 'caffeineFree';

export type PairingCategoryKey = 'savory' | 'coffee' | 'iced' | 'fizz' | 'sweet';

export interface BuddyComboBox {
  id: string;
  title: string;
  tagline: string;
  minPeople: number;
  maxPeople: number;
  itemKeywords: string[];
  discountLabel: string;
}

export interface BuddySalesConfig {
  spotlightKeywords: string[];
  mostDemandingKeywords: string[];
  dessertKeywords: string[];
  drinkKeywords: string[];
  upsellThresholdRs: number;
  freeDeliveryThresholdRs?: number;
  comboBoxes: BuddyComboBox[];
}

export const PAIRING_MATRIX: Record<
  PairingCategoryKey,
  {
    triggerKeywords: string[];
    pairKeywords: string[];
    badge: string;
    pitch: (name: string, price: number) => string;
  }
> = {
  savory: {
    triggerKeywords: ['sandwich', 'burger', 'wrap', 'panini', 'fries', 'pasta', 'chicken', 'croissant', 'toast'],
    pairKeywords: ['fizz', 'mojito', 'soda', 'iced', 'lemonade', 'cooler', 'frappe'],
    badge: 'Drink Pairing',
    pitch: (name, price) => `Wash it down with a chilled ${name} (+Rs. ${price})!`,
  },
  coffee: {
    triggerKeywords: ['espresso', 'latte', 'cappuccino', 'americano', 'mocha', 'coffee', 'macchiato'],
    pairKeywords: ['brownie', 'cake', 'cookie', 'cheesecake', 'croissant'],
    badge: 'Perfect Pairing',
    pitch: (name, price) => `Your drink deserves company! Pair it with ${name} for +Rs. ${price}.`,
  },
  iced: {
    triggerKeywords: ['iced', 'frappe', 'cold', 'shake'],
    pairKeywords: ['gelato', 'ice cream', 'waffle', 'brownie', 'cookie'],
    badge: 'Chill Pairing',
    pitch: (name, price) => `Double the treat — pair it with ${name} (+Rs. ${price})!`,
  },
  fizz: {
    triggerKeywords: ['fizz', 'mojito', 'soda', 'cooler', 'lemonade'],
    pairKeywords: ['sandwich', 'fries', 'brownie', 'cookie', 'wrap'],
    badge: 'Perfect Pairing',
    pitch: (name, price) => `Pair your fizz with ${name} (+Rs. ${price})!`,
  },
  sweet: {
    triggerKeywords: ['brownie', 'cake', 'cheesecake', 'cookie', 'waffle', 'donut', 'muffin', 'pastry', 'ice cream', 'gelato'],
    pairKeywords: ['espresso', 'americano', 'latte', 'cappuccino', 'mojito', 'fizz'],
    badge: 'Complete Your Order',
    pitch: (name, price) => `Balance the sweetness with ${name} (+Rs. ${price})!`,
  },
};

export const OBJECTION_FILTERS: Array<{
  id: BuddyObjectionFilter;
  label: string;
  maxPrice?: number;
  excludeKeywords?: string[];
}> = [
  {
    id: 'under500',
    label: 'Under Rs. 500',
    maxPrice: 500,
    excludeKeywords: [
      'water',
      'mineral',
      'bottle',
      'add-on',
      'addon',
      'extra shot',
      'syrup',
      'topping',
      'packaging',
    ],
  },
  {
    id: 'notTooSweet',
    label: 'Not too sweet',
    excludeKeywords: [
      'brownie',
      'cake',
      'cheesecake',
      'lotus',
      'caramel',
      'chocolate',
      'sundae',
      'waffle',
      'donut',
      'cookie',
      'sweet',
      'fudge',
    ],
  },
  {
    id: 'caffeineFree',
    label: 'Caffeine-free',
    excludeKeywords: [
      'espresso',
      'coffee',
      'latte',
      'cappuccino',
      'americano',
      'mocha',
      'macchiato',
      'frappe',
    ],
  },
];

export const DEFAULT_BUDDY_SALES_CONFIG: BuddySalesConfig = {
  spotlightKeywords: ['spanish', 'caramel', 'brownie', 'frappe', 'lotus', 'espresso'],
  mostDemandingKeywords: ['iced latte', 'latte', 'mojito', 'frappe', 'brownie', 'sandwich'],
  dessertKeywords: ['cookie', 'cake', 'ice cream', 'icecream', 'sundae', 'brownie', 'cheesecake', 'pastry', 'donut', 'muffin', 'waffle', 'sweet'],
  drinkKeywords: ['coffee', 'espresso', 'latte', 'americano', 'cappuccino', 'mocha', 'frappe', 'fizz', 'soda', 'mojito', 'tea', 'shake', 'cooler'],
  upsellThresholdRs: 1500,
  comboBoxes: [
    {
      id: 'solo-boost',
      title: 'Solo Power Boost',
      tagline: '1 signature drink + 1 cookie, cake, or brownie',
      minPeople: 1,
      maxPeople: 1,
      itemKeywords: ['latte', 'espresso', 'cookie', 'cake', 'brownie', 'ice cream'],
      discountLabel: 'Best Solo Pairing',
    },
    {
      id: 'duo-date',
      title: 'Fizz & Brew Duo',
      tagline: '2 chilled drinks + cake, cookie, or ice cream to share',
      minPeople: 2,
      maxPeople: 2,
      itemKeywords: ['frappe', 'mojito', 'latte', 'cake', 'cookie', 'ice cream', 'cheesecake'],
      discountLabel: 'Made for 2',
    },
    {
      id: 'squad-box',
      title: 'Late-Night Squad Box',
      tagline: 'Beverages + cookies, cakes, ice cream & bites for the crew',
      minPeople: 3,
      maxPeople: 6,
      itemKeywords: ['latte', 'mojito', 'shake', 'cookie', 'cake', 'ice cream', 'brownie', 'sandwich'],
      discountLabel: 'Squad Favorite',
    },
  ],
};

export function getTimeSlot(hour: number): TimeSlot {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 6 && normalized <= 11) return 'morning';
  if (normalized >= 12 && normalized <= 16) return 'afternoon';
  if (normalized >= 17 && normalized <= 21) return 'evening';
  return 'latenight';
}

