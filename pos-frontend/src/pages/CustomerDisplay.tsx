import React, { useState, useEffect } from 'react';
import { Coffee, CheckCircle } from 'lucide-react';
import { displaySync, DisplayPayload } from '../services/displayChannel.js';
import { Footer } from '../components/Footer';

export const CustomerDisplay: React.FC = () => {
  const [data, setData] = useState<DisplayPayload>({ type: 'IDLE' });

  useEffect(() => {
    const unsubscribe = displaySync.subscribe((payload) => {
      setData(payload);

      // Auto revert to IDLE after 8 seconds of order paid
      if (payload.type === 'ORDER_PAID') {
        const timer = setTimeout(() => {
          setData({ type: 'IDLE' });
        }, 8000);
        return () => clearTimeout(timer);
      }
    });

    return () => unsubscribe();
  }, []);

  if (data.type === 'ORDER_PAID') {
    return (
      <div className="h-screen w-screen bg-cafe-bg text-cafe-black flex flex-col items-center justify-center p-8 select-none">
        <div className="w-full max-w-lg rounded border border-cafe-border bg-cafe-surface p-8 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-full bg-cafe-black text-cafe-bg flex items-center justify-center">
            <CheckCircle size={36} />
          </div>

          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-cafe-grey">Order Token</span>
            <h1 className="text-6xl font-extrabold mt-1">#{data.tokenNumber}</h1>
          </div>

          <div className="border-t border-b border-cafe-border py-4 space-y-2">
            <div className="flex justify-between text-base text-cafe-grey">
              <span>Total Paid</span>
              <span className="font-bold text-cafe-black">Rs. {data.total}</span>
            </div>
            {data.changeDue && data.changeDue > 0 ? (
              <div className="flex justify-between text-xl font-bold text-cafe-black pt-1 border-t border-cafe-border">
                <span>Change Returned</span>
                <span>Rs. {data.changeDue}</span>
              </div>
            ) : null}
          </div>

          <p className="text-sm font-semibold tracking-tight text-cafe-grey">
            Thank you for visiting Fizz & Brew!
          </p>
        </div>
      </div>
    );
  }

  if (data.type === 'CART_UPDATE' && data.items && data.items.length > 0) {
    return (
      <div className="h-screen w-screen bg-cafe-bg text-cafe-black flex flex-col overflow-hidden select-none">
        {/* Header */}
        <header className="h-16 border-b border-cafe-border px-8 flex items-center justify-between bg-cafe-surface shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-cafe-black text-cafe-bg flex items-center justify-center font-bold">
              <Coffee size={20} />
            </div>
            <span className="font-bold text-xl tracking-tight">Fizz & Brew</span>
          </div>
          <span className="text-xs font-bold text-cafe-grey tracking-wider uppercase">Your Order</span>
        </header>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Items List */}
          <div className="flex-1 p-8 overflow-y-auto space-y-3">
            {data.items.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="p-4 rounded border border-cafe-border bg-cafe-surface flex justify-between items-center"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded bg-cafe-bg border border-cafe-border flex items-center justify-center font-bold text-sm">
                      {item.quantity}x
                    </span>
                    <div>
                      <h3 className="font-bold text-base leading-tight">{item.name}</h3>
                      <span className="text-xs text-cafe-grey">{item.variantName}</span>
                    </div>
                  </div>
                </div>
                <span className="font-bold text-lg">Rs. {item.subtotal}</span>
              </div>
            ))}
          </div>

          {/* Totals Summary Column */}
          <div className="w-96 border-l border-cafe-border bg-cafe-surface p-8 flex flex-col justify-between shrink-0">
            <div className="space-y-4">
              <h2 className="font-bold text-lg border-b border-cafe-border pb-3">Order Summary</h2>
              <div className="space-y-2 text-sm text-cafe-grey">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-cafe-black">Rs. {data.subtotal}</span>
                </div>
                {data.discount && data.discount > 0 ? (
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span className="font-semibold text-cafe-black">-Rs. {data.discount}</span>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="pt-6 border-t border-cafe-border">
              <span className="text-xs font-bold uppercase tracking-wider text-cafe-grey">Total Payable</span>
              <div className="text-4xl font-extrabold text-cafe-black mt-1">Rs. {data.total}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // IDLE State
  return (
    <div className="h-[100dvh] w-full bg-cafe-bg text-cafe-black flex flex-col justify-between select-none">
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <div className="text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-cafe-black text-cafe-bg flex items-center justify-center shadow-lg">
            <Coffee size={40} />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight">Fizz & Brew</h1>
          <p className="text-cafe-grey text-base font-medium">Specialty Coffee & Refreshing Sodas</p>
        </div>
      </div>
      <Footer />
    </div>
  );
};

