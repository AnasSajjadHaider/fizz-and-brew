import { describe, expect, it } from 'vitest';
import { computeBuddyRoiMetrics, type BuddyRoiOrderRow } from '../websiteController';

describe('computeBuddyRoiMetrics', () => {
  it('returns zeroed metrics without NaN when there are no online orders', () => {
    const result = computeBuddyRoiMetrics([]);
    expect(result.buddyRevenue).toBe(0);
    expect(result.directRevenue).toBe(0);
    expect(result.buddyItemsSold).toBe(0);
    expect(result.directItemsSold).toBe(0);
    expect(result.buddyOrderSharePct).toBe(0);
    expect(result.buddyOrderAov).toBe(0);
    expect(result.directOrderAov).toBe(0);
    expect(result.aovLiftPct).toBe(0);
    expect(result.topBuddyItems).toEqual([]);
  });

  it('separates buddy-driven vs direct items, calculates AOV lift, and ranks top buddy items', () => {
    const rows: BuddyRoiOrderRow[] = [
      {
        id: 'ord-1',
        grandTotal: 1650,
        items: [
          { productId: 'p1', productName: 'Spanish Latte', quantity: 1, subtotal: 650, addedViaBuddy: false },
          { productId: 'p2', productName: 'Fudge Brownie', quantity: 2, subtotal: 1000, addedViaBuddy: true },
        ],
      },
      {
        id: 'ord-2',
        grandTotal: 590,
        items: [
          { productId: 'p3', productName: 'Cafe Latte', quantity: 1, subtotal: 590, addedViaBuddy: false },
        ],
      },
    ];

    const result = computeBuddyRoiMetrics(rows);
    expect(result.buddyRevenue).toBe(1000);
    expect(result.directRevenue).toBe(1240);
    expect(result.buddyItemsSold).toBe(2);
    expect(result.directItemsSold).toBe(2);
    expect(result.buddyOrdersCount).toBe(1);
    expect(result.directOrdersCount).toBe(1);
    expect(result.buddyOrderSharePct).toBe(50);
    expect(result.buddyOrderAov).toBe(1650);
    expect(result.directOrderAov).toBe(590);
    expect(result.aovLiftPct).toBe(180);
    expect(result.topBuddyItems[0]).toEqual({
      productId: 'p2',
      productName: 'Fudge Brownie',
      quantitySold: 2,
      revenue: 1000,
    });
  });
});

