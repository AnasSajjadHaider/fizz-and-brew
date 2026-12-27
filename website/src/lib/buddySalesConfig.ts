export type BuddyMood = 'coffee' | 'fizz' | 'sweet' | 'savory';

export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'latenight';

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
  comboBoxes: BuddyComboBox[];
}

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

