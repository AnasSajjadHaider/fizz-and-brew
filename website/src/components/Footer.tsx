'use client';

import React from 'react';
import Link from 'next/link';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref } from '@/lib/format';
import { HeroRibbonTicker } from '@/components/motion/HeroRibbonTicker';
import { CupFrame } from '@/components/motion/CoffeeMotion';

const FOOTER_LEFT_LINKS = [
  { href: '/', label: 'HOME' },
  { href: '/#menu', label: 'MENU' },
  { href: '/track', label: 'TRACK ORDER' },
  { href: '/contact', label: 'CONTACT' },
];

export function Footer() {
  const { publicConfig, menuTickerItems } = useCartUI();
  const cafePhone = publicConfig?.cafePhone ?? null;
  const phoneHref = formatPhoneHref(cafePhone);

  return (
    <footer
      className="w-full bg-darkBrown text-textOnDark overflow-hidden border-t border-primary/15"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 60% 45% at 50% 42%, rgba(226,184,107,0.10) 0%, transparent 70%), linear-gradient(180deg, #3B2314 0%, #261409 100%)',
      }}
    >
      {/* Curved Ribbon Ticker across top of Footer */}
      <div className="w-full pt-4">
        <HeroRibbonTicker
          items={menuTickerItems.length > 0 ? menuTickerItems : undefined}
          separator="  -  "
          speed={65}
        />
      </div>

      {/* 3-Column Middle: Left Links | Center Splash Cup | Right Info */}
      <div className="mx-auto max-w-content px-5 tablet:px-[30px] pt-8 pb-10">
        <div className="grid grid-cols-1 tablet:grid-cols-3 items-center gap-10">
          {/* Left Navigation Column */}
          <nav
            aria-label="Footer navigation"
            className="flex flex-col items-center tablet:items-start gap-2.5"
          >
            {FOOTER_LEFT_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="nav-link-underline font-label text-sm uppercase tracking-widest text-textOnDark/90 hover:text-primary transition-colors py-1"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Center Floating Splash Cup */}
          <div className="flex justify-center">
            <CupFrame amplitude={6}>
              <img
                src="/images/cta-coffee.png"
                alt="Fizz & Brew Signature Cup"
                className="h-[190px] tablet:h-[230px] w-auto object-contain select-none"
              />
            </CupFrame>
          </div>

          {/* Right Hours / Contact Column */}
          <div className="flex flex-col items-center tablet:items-end gap-2.5 text-center tablet:text-right">
            <span className="font-label text-sm uppercase tracking-widest text-textOnDark/90">
              ALL DAYS OPEN: 9AM – 3AM
            </span>
            <Link
              href="/#menu"
              className="nav-link-underline font-label text-sm uppercase tracking-widest text-primary hover:text-textOnDark transition-colors py-1"
            >
              ORDER
            </Link>
            {cafePhone && phoneHref ? (
              <a
                href={phoneHref}
                className="nav-link-underline font-label text-sm uppercase tracking-widest text-textOnDark/90 hover:text-primary transition-colors py-1"
              >
                {cafePhone}
              </a>
            ) : (
              <Link
                href="/contact"
                className="nav-link-underline font-label text-sm uppercase tracking-widest text-textOnDark/90 hover:text-primary transition-colors py-1"
              >
                LOCATION
              </Link>
            )}
          </div>
        </div>

        {/* Legal / Copyright Row */}
        <div className="mt-12 flex flex-col tablet:flex-row items-center justify-between gap-4 font-label text-xs uppercase tracking-widest text-textOnDark/65">
          <p>&copy; {new Date().getFullYear()} FIZZ &amp; BREW. ALL RIGHTS RESERVED.</p>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link href="/legal" className="hover:text-textOnDark transition-colors">
              PRIVACY POLICY
            </Link>
            <Link href="/legal#terms" className="hover:text-textOnDark transition-colors">
              TERMS &amp; CONDITIONS
            </Link>
            <Link href="/refund-policy" className="hover:text-textOnDark transition-colors">
              REFUND POLICY
            </Link>
          </div>
        </div>

        {/* Agency Signature */}
        <div className="mt-5 pt-5 border-t border-primary/10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center font-label text-[11px] uppercase tracking-[0.16em] text-textOnDark/60">
          <span>POS &amp; WEBSITE CRAFTED &amp; POWERED BY</span>
          <a
            href="https://systemsten.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="nav-link-underline text-primary hover:text-textOnDark transition-colors py-1"
          >
            SYSTEMSTEN.COM
          </a>
          <span aria-hidden="true" className="text-textOnDark/35">·</span>
          <a
            href="https://wa.me/923282790838?text=Hi%20Systemsten%2C%20I%20saw%20Fizz%20%26%20Brew%20and%20want%20to%20discuss%20a%20project"
            target="_blank"
            rel="noopener noreferrer"
            className="nav-link-underline text-textOnDark/80 hover:text-primary transition-colors py-1"
          >
            +92 328 2790838
          </a>
        </div>
      </div>

      {/* Massive Full-Width Display Wordmark */}
      <div className="w-full px-3 pt-2 pb-4 tablet:pb-6 select-none overflow-hidden">
        <p
          aria-hidden="true"
          className="font-label uppercase text-textOnDark text-center whitespace-nowrap text-[clamp(3.4rem,16vw,14.5rem)] leading-[0.92] tracking-[0.02em]"
        >
          FIZZ &amp; BREW
        </p>
      </div>
    </footer>
  );
}
