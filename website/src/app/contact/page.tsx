'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, Mail, MapPin, Phone, ShoppingBag, Truck } from 'lucide-react';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref, formatWhatsAppHref } from '@/lib/format';
import {
  BlockReveal,
  HeroTitleReveal,
} from '@/components/motion/CoffeeMotion';

export default function ContactPage() {
  const { publicConfig } = useCartUI();
  const cafePhone = publicConfig?.cafePhone || '+92 311 0044032';
  const phoneHref = formatPhoneHref(cafePhone) || 'tel:+923110044032';
  const whatsappHref = formatWhatsAppHref(cafePhone) || 'https://wa.me/923110044032';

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
            className="font-label text-4xl tablet:text-6xl uppercase tracking-wide text-textOnDark leading-tight"
          />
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
                  Phone &amp; Email
                </h2>
                <p className="font-body text-base text-darkBrown/80">
                  Call, WhatsApp, or email us directly for orders, table inquiries, or feedback.
                </p>
              </div>
              <div className="space-y-2.5">
                <a
                  href={phoneHref}
                  className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-pill bg-primary px-5 font-label text-base uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  <span>{cafePhone}</span>
                </a>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-pill bg-[#1E7E45] px-5 font-label text-base uppercase tracking-wider text-white hover:bg-[#166534] transition-colors"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0"
                  >
                    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .16 5.33.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.32-1.66a11.86 11.86 0 0 0 5.74 1.46h.01c6.57 0 11.9-5.33 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42Zm-8.46 18.3h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.23c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.46-4.44 9.9-9.89 9.9Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
                  </svg>
                  <span>WhatsApp Chat</span>
                </a>
                <a
                  href="mailto:fizzandbrew1@gmail.com"
                  className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-pill border border-hairline bg-white px-5 font-body text-sm font-medium text-darkBrown hover:border-darkBrown transition-colors"
                >
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>fizzandbrew1@gmail.com</span>
                </a>
              </div>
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
                  Open all days from 9:00 AM to 3:00 AM.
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
                  href="/#menu"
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
    </div>
  );
}
