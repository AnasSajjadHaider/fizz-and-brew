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

  it('generates binary KOT with cut command and token number', () => {
    const buffer = EscPosGenerator.generateKOT(sampleOrder);
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(50);

    const text = buffer.toString('latin1');
    expect(text).toContain('FIZZ & BREW');
    expect(text).toContain('* KITCHEN TOKEN *');
    expect(text).toContain('#42');
    expect(text).toContain('Caramel Frappe');
    expect(text).toContain('+ Extra Shot');
    expect(text).toContain(EscPosGenerator.CUT);
  });

  it('generates binary Customer Receipt with payment breakdown and change due', () => {
    const buffer = EscPosGenerator.generateCustomerReceipt(sampleOrder);
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(100);

    const text = buffer.toString('latin1');
    expect(text).toContain('INV-2026-0042');
    expect(text).toContain('Token: #42');
    expect(text).toContain('TOTAL PAYABLE:         Rs. 1530');
    expect(text).toContain('Cash Tendered:         Rs. 2000');
    expect(text).toContain('Change Returned:       Rs. 470');
    expect(text).toContain('Thank you for your visit!');
    expect(text).toContain(EscPosGenerator.CUT);
  });
});

