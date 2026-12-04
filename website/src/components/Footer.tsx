'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Clock, MapPin } from 'lucide-react';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref } from '@/lib/format';

export function Footer() {
  const { publicConfig } = useCartUI();
  const cafePhone = publicConfig?.cafePhone ?? null;
  const phoneHref = formatPhoneHref(cafePhone);

  return (
    <footer className="w-full bg-darkBrown text-textOnDark border-t border-textOnDark/15">
      <div className="mx-auto max-w-content px-5 tablet:px-[30px] py-14 tablet:py-16">
        <div className="grid grid-cols-1 tablet:grid-cols-3 gap-10 pb-12 border-b border-textOnDark/15">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <img
                src="/images/logo.png"
                alt="Fizz & Brew"
                className="h-10 w-auto object-contain"
              />
              <span className="font-heading text-lg uppercase tracking-wide text-textOnDark">
                Fizz &amp; Brew
              </span>
            </Link>
            <p className="font-body text-base text-textOnDark/80 max-w-xs leading-relaxed">
              Small-batch espresso, velvety cold brews, and house-crafted craft sodas
              made fresh to order for pickup or doorstep delivery.
            </p>
            {cafePhone && phoneHref && (
              <a
                href={phoneHref}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-pill border border-textOnDark/25 px-4 font-label text-base uppercase tracking-wider text-primary hover:bg-textOnDark hover:text-darkBrown transition-colors"
              >
                <Phone className="h-4 w-4" />
                <span>Call Us: {cafePhone}</span>
              </a>
            )}
          </div>

          {/* Navigation Column */}
          <div>
            <h3 className="font-label text-lg uppercase tracking-wider text-primary mb-4">
              Explore
            </h3>
            <ul className="space-y-1 font-body text-base">
              <li>
                <Link
                  href="/menu"
                  className="inline-flex min-h-[44px] items-center text-textOnDark/85 hover:text-primary transition-colors"
                >
                  Live Menu &amp; Order
                </Link>
              </li>
              <li>
                <Link
                  href="/track"
                  className="inline-flex min-h-[44px] items-center text-textOnDark/85 hover:text-primary transition-colors"
                >
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="inline-flex min-h-[44px] items-center text-textOnDark/85 hover:text-primary transition-colors"
                >
                  Our Story
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="inline-flex min-h-[44px] items-center text-textOnDark/85 hover:text-primary transition-colors"
                >
                  Contact &amp; Hours
                </Link>
              </li>
              <li>
                <Link
                  href="/legal"
                  className="inline-flex min-h-[44px] items-center text-textOnDark/85 hover:text-primary transition-colors"
                >
                  Terms &amp; Privacy
                </Link>
              </li>
            </ul>
          </div>

          {/* Cafe Info Column */}
          <div className="space-y-4">
            <h3 className="font-label text-lg uppercase tracking-wider text-primary">
              Cafe Hours &amp; Pickup
            </h3>
            <div className="space-y-3 font-body text-base text-textOnDark/85">
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-textOnDark font-medium">Open Daily</p>
                  <p>8:00 AM – 11:30 PM (Live Shift Controlled)</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-textOnDark font-medium">Fizz &amp; Brew Roastery</p>
                  <p>Pickup Counter &amp; Local Express Delivery</p>
                </div>
              </div>
            </div>
            <Link
              href="/menu"
              className="inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-6 font-label text-base uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark"
            >
              Order Now
            </Link>
          </div>
        </div>

        <div className="pt-8 flex flex-col tablet:flex-row items-center justify-between gap-4 font-body text-sm text-textOnDark/65">
          <p>&copy; {new Date().getFullYear()} Fizz &amp; Brew. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link href="/legal" className="hover:text-textOnDark transition-colors">
              Privacy Policy
            </Link>
            <Link href="/legal#terms" className="hover:text-textOnDark transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
