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

  it('generates UNPAID BILL with both Cash and Card tax totals within column limits', () => {
    const unpaidOrder: PrintOrderData = {
      ...sampleOrder,
      paymentMethod: null,
      cashTendered: null,
      changeDue: null,
      isUnpaid: true,
      cashTaxRate: 15,
      cashTaxAmount: 229.5,
      cashTotal: 1759.5,
      cardTaxRate: 8,
      cardTaxAmount: 122.4,
      cardTotal: 1652.4,
    };

    const bill80 = EscPosGenerator.generateTextReceipt(unpaidOrder, 80);
    expect(bill80).toContain('UNPAID BILL');
    expect(bill80).toContain('Cash (15% Tax):');
    expect(bill80).toContain('Rs. 1,759.50');
    expect(bill80).toContain('Card (8% Tax):');
    expect(bill80).toContain('Rs. 1,652.40');
    expect(bill80).not.toContain('Paid Via:');

    for (const line of bill80.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(42);
    }

    const bill58 = EscPosGenerator.generateTextReceipt(unpaidOrder, 58);
    expect(bill58).toContain('UNPAID BILL');
    for (const line of bill58.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
  });
});
