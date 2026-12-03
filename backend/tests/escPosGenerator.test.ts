import { describe, it, expect } from 'vitest';
import { EscPosGenerator, PrintOrderData } from '../src/services/EscPosGenerator.js';

describe('EscPosGenerator (TDD)', () => {
  const sampleOrder: PrintOrderData = {
    invoiceNumber: 'INV-2026-0042',
    dailyTokenNumber: 42,
    orderType: 'DINE_IN',
    tableNumber: 'T-04',
    cashierName: 'Bilal',
    customerName: 'Hamza',
    customerPhone: '03001234567',
    items: [
      {
        name: 'Caramel Frappe',
        variantName: 'Regular',
        quantity: 2,
        unitPrice: 850,
        subtotal: 1700,
        modifiers: ['Extra Shot'],
      },
    ],
    subtotal: 1700,
    discountAmount: 170,
    grandTotal: 1530,
    paymentMethod: 'CASH',
    cashTendered: 2000,
    changeDue: 470,
  };

  it('generates 80mm binary KOT with cut command and token number', () => {
    const buffer = EscPosGenerator.generateKOT(sampleOrder, 80);
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(50);

    const text = buffer.toString('latin1');
    expect(text).toContain('FIZZ & BREW');
    expect(text).toContain('THE SPOT FOR CHILL');
    expect(text).toContain('* KITCHEN TOKEN *');
    expect(text).toContain('#42');
    expect(text).toContain('Caramel Frappe');
    expect(text).toContain('+ Extra Shot');
    expect(text).toContain(EscPosGenerator.CUT);
  });

  it('generates 58mm binary KOT with compact formatting', () => {
    const buffer = EscPosGenerator.generateKOT(sampleOrder, 58);
    expect(buffer).toBeInstanceOf(Buffer);
    const text = buffer.toString('latin1');
    expect(text).toContain('FIZZ & BREW');
    expect(text).toContain('#42');
    expect(text).toContain('--------------------------------'); // 32 chars divider
    expect(text).toContain(EscPosGenerator.CUT);
  });

  it('generates 80mm binary Customer Receipt with payment breakdown and change due', () => {
    const buffer = EscPosGenerator.generateCustomerReceipt(sampleOrder, 80);
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(100);

    const text = buffer.toString('latin1');
    expect(text).toContain('INV-2026-0042');
    expect(text).toContain('Token: #42');
    expect(text).toContain('TOTAL PAYABLE:');
    expect(text).toContain('Rs. 1,530.00');
    expect(text).toContain('Cash Tendered:');
    expect(text).toContain('Rs. 2,000.00');
    expect(text).toContain('Change Returned:');
    expect(text).toContain('Rs. 470.00');
    expect(text).toContain('Thank you for chilling with us!');
    expect(text).toContain(EscPosGenerator.CUT);
  });

  it('generates 58mm binary Customer Receipt with compact 32-column layout', () => {
    const buffer = EscPosGenerator.generateCustomerReceipt(sampleOrder, 58);
    expect(buffer).toBeInstanceOf(Buffer);

    const text = buffer.toString('latin1');
    expect(text).toContain('ITEM              QTY     TOTAL');
    expect(text).toContain('================================'); // 32 chars divider
    expect(text).toContain('Rs. 1,530.00');
    expect(text).toContain(EscPosGenerator.CUT);
  });

  it('generates plain ASCII preview text for KOT and Receipt', () => {
    const textKOT = EscPosGenerator.generateTextKOT(sampleOrder, 80);
    expect(textKOT).toContain('FIZZ & BREW');
    expect(textKOT).toContain('* KITCHEN TOKEN *');
    expect(textKOT).toContain('[ #42 ]');
    expect(textKOT).toContain('Caramel Frappe');

    const textReceipt = EscPosGenerator.generateTextReceipt(sampleOrder, 80);
    expect(textReceipt).toContain('FIZZ & BREW');
    expect(textReceipt).toContain('THE SPOT FOR CHILL');
    expect(textReceipt).toContain('INV-2026-0042');
    expect(textReceipt).toContain('TOTAL PAYABLE:');
    expect(textReceipt).toContain('Rs. 1,530.00');
  });

  it('marks EDITED on KOT header and edited item lines within column limits', () => {
    const editedOrder: PrintOrderData = {
      ...sampleOrder,
      isEdited: true,
      items: [
        { ...sampleOrder.items[0], isEdited: true },
        {
          name: 'Iced Latte',
          variantName: 'Large',
          quantity: 1,
          unitPrice: 700,
          subtotal: 700,
          isEdited: false,
        },
      ],
    };

    const kot80 = EscPosGenerator.generateTextKOT(editedOrder, 80);
    expect(kot80).toContain('EDITED ORDER');
    expect(kot80).toContain('Caramel Frappe (Regular) [EDITED]');
    expect(kot80).not.toContain('Iced Latte (Large) [EDITED]');

    for (const line of kot80.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(42);
    }

    const kot58 = EscPosGenerator.generateTextKOT(editedOrder, 58);
    expect(kot58).toContain('EDITED ORDER');
    for (const line of kot58.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
  });
});
