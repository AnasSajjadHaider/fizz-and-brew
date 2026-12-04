'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, MapPin, Phone, ShoppingBag, Truck } from 'lucide-react';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref } from '@/lib/format';
import {
  BlockReveal,
  HeroTitleReveal,
  SectionHeadingReveal,
} from '@/components/motion/CoffeeMotion';

export default function ContactPage() {
  const { publicConfig } = useCartUI();
  const cafePhone = publicConfig?.cafePhone ?? null;
  const phoneHref = formatPhoneHref(cafePhone);

  return (
    <div className="w-full overflow-x-hidden">
      {/* Header */}
      <section className="bg-darkBrown text-textOnDark py-[60px] tablet:py-[80px] border-b border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-4">
          <p className="font-label text-base uppercase tracking-widest text-primary">
            Get In Touch
          </p>
          <HeroTitleReveal
            text="VISIT OR CALL FIZZ & BREW"
            className="font-heading text-4xl tablet:text-6xl uppercase text-textOnDark leading-tight"
          />
          <p className="max-w-headingBlock font-body text-lg tablet:text-xl text-textOnDark/85">
            Questions about an active order, allergens, or catering? Reach our counter
            team directly.
          </p>
        </div>
      </section>

      {/* Contact Cards */}
      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] grid grid-cols-1 tablet:grid-cols-3 gap-6">
          <BlockReveal rise={24}>
            <div className="flex h-full flex-col justify-between rounded-card border border-hairline bg-warmWhite p-6 space-y-5">
              <div className="space-y-3">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-pill bg-darkBrown text-primary">
                  <Phone className="h-5 w-5" />
                </div>
                <h2 className="font-label text-2xl uppercase text-darkBrown">
                  Cafe Counter Phone
                </h2>
                <p className="font-body text-base text-darkBrown/80">
                  Call our front counter directly for urgent order updates or pickup help.
                </p>
              </div>
              {cafePhone && phoneHref ? (
                <a
                  href={phoneHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-pill bg-primary px-6 font-label text-lg uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  <span>{cafePhone}</span>
                </a>
              ) : (
                <p className="rounded-faq border border-hairline bg-white px-4 py-3 font-body text-sm text-darkBrown/75">
                  Counter phone line is available during active cafe hours.
                </p>
              )}
            </div>
          </BlockReveal>

          <BlockReveal rise={24} delay={0.1}>
            <div className="flex h-full flex-col justify-between rounded-card border border-hairline bg-warmWhite p-6 space-y-5">
              <div className="space-y-3">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-pill bg-darkBrown text-primary">
                  <Clock className="h-5 w-5" />
                </div>
                <h2 className="font-label text-2xl uppercase text-darkBrown">
                  Opening Hours
                </h2>
                <p className="font-body text-base text-darkBrown/80">
                  Open daily from 8:00 AM to 11:30 PM. Online ordering automatically syncs
                  with our live cafe shift status.
                </p>
              </div>
              <div className="rounded-faq border border-hairline bg-white px-4 py-3 font-label text-base uppercase text-darkBrown">
                Status:{' '}
                <span className={publicConfig?.isOpen && !publicConfig?.isPaused ? 'text-green-700' : 'text-darkBrown/75'}>
                  {publicConfig === null
                    ? 'Checking live status...'
                    : publicConfig.isOpen && !publicConfig.isPaused
                    ? 'Open for Online Orders'
                    : publicConfig.isPaused
                    ? 'Temporarily Paused'
                    : 'Currently Closed'}
                </span>
              </div>
            </div>
          </BlockReveal>

          <BlockReveal rise={24} delay={0.2}>
            <div className="flex h-full flex-col justify-between rounded-card border border-hairline bg-warmWhite p-6 space-y-5">
              <div className="space-y-3">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-pill bg-darkBrown text-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <h2 className="font-label text-2xl uppercase text-darkBrown">
                  Pickup &amp; Delivery
                </h2>
                <p className="font-body text-base text-darkBrown/80">
                  Order online for fast counter pickup or doorstep delivery with live
                  preparation tracking.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/menu"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-pill bg-darkBrown px-4 font-label text-base uppercase text-textOnDark hover:bg-deepBrown transition-colors"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>Order</span>
                </Link>
                <Link
                  href="/track"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-pill border border-hairline bg-white px-4 font-label text-base uppercase text-darkBrown hover:border-darkBrown transition-colors"
                >
                  <Truck className="h-4 w-4" />
                  <span>Track</span>
                </Link>
              </div>
            </div>
          </BlockReveal>
        </div>
      </section>

      {/* Ambiance Banner */}
      <section className="bg-warmWhite border-t border-hairline py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] grid grid-cols-1 tablet:grid-cols-12 gap-8 items-center">
          <div className="tablet:col-span-6 space-y-4">
            <SectionHeadingReveal
              text="SKIP THE LINE WITH LIVE ORDERING"
              as="h2"
              className="font-heading text-3xl tablet:text-4xl uppercase text-darkBrown"
            />
            <p className="font-body text-lg text-darkBrown/80">
              Place your order from your phone before you arrive. We will notify you on
              the live tracking page the moment your drinks hit the pickup counter.
            </p>
            <Link
              href="/menu"
              className="inline-flex min-h-[48px] items-center justify-center rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
            >
              Order Now
            </Link>
          </div>
          <div className="tablet:col-span-6 overflow-hidden rounded-card border border-hairline bg-white">
            <img
              src="/images/ambiance-1.png"
              alt="Fizz & Brew Interior"
              className="w-full h-[260px] tablet:h-[320px] object-cover"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
