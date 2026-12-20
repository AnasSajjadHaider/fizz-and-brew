'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Clock, Search } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/format';

export default function TrackLookupPage() {
  const router = useRouter();
  const { recentOrders, isHydrated } = useCart();
  const [orderNumber, setOrderNumber] = useState('');

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = orderNumber.trim().replace(/^#+/, '');
    if (!trimmed) return;
    router.push(`/track/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="w-full bg-white pb-16">
      <section className="bg-darkBrown text-textOnDark py-12 border-b border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-3">
          <p className="font-label text-base uppercase tracking-widest text-primary">
            Live Order Status
          </p>
          <h1 className="font-heading text-3xl tablet:text-5xl uppercase text-textOnDark">
            TRACK YOUR ORDER
          </h1>
          <p className="font-body text-base tablet:text-lg text-textOnDark/85 max-w-headingBlock">
            Enter your order number below or pick one of your recent orders from this
            device.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-block px-5 tablet:px-[30px] pt-10 space-y-10">
        {/* Lookup Form */}
        <form
          onSubmit={handleLookup}
          className="rounded-card border border-hairline bg-warmWhite p-6 space-y-4"
        >
          <label
            htmlFor="orderNumberInput"
            className="block font-label text-xl uppercase text-darkBrown"
          >
            Order Number
          </label>
          <div className="flex flex-col tablet:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-darkBrown/45" />
              <input
                id="orderNumberInput"
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g., FB-1001"
                className="w-full min-h-[48px] rounded-pill border border-hairline bg-white pl-12 pr-5 font-label text-lg uppercase tracking-wider text-darkBrown placeholder:normal-case placeholder:font-body placeholder:text-darkBrown/45 focus:border-darkBrown focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
            >
              <span>Track Status</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </form>

        {/* Recent Orders from localStorage */}
        <div className="space-y-4">
          <h2 className="font-heading text-2xl uppercase text-darkBrown">
            Recent Orders on This Device
          </h2>
          {!isHydrated ? (
            <p className="font-body text-base text-darkBrown/70">Loading...</p>
          ) : recentOrders.length === 0 ? (
            <div className="rounded-card border border-hairline bg-warmWhite p-8 text-center space-y-4">
              <Clock className="mx-auto h-8 w-8 text-darkBrown/40" />
              <p className="font-body text-base text-darkBrown/75">
                No recent orders saved on this device yet.
              </p>
              <Link
                href="/#menu"
                className="inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-6 font-label text-base uppercase tracking-wider text-darkBrown"
              >
                Order Now
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <Link
                  key={order.orderNumber}
                  href={`/track/${encodeURIComponent(order.orderNumber)}`}
                  className="flex items-center justify-between gap-4 rounded-card border border-hairline bg-warmWhite p-4 hover:border-darkBrown/40 transition-colors"
                >
                  <div className="space-y-1">
                    <p className="font-heading text-lg uppercase text-darkBrown">
                      #{order.orderNumber}
                    </p>
                    <p className="font-body text-sm text-darkBrown/75">
                      {order.fulfillmentType === 'DELIVERY'
                        ? 'Delivery'
                        : 'Counter Pickup'}{' '}
                      · {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-label text-lg text-darkBrown">
                      {formatPrice(order.grandTotal)}
                    </span>
                    <span className="inline-flex min-h-[36px] items-center rounded-pill bg-primary px-4 font-label text-sm uppercase text-darkBrown">
                      Track
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
