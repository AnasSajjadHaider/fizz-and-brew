'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/menu', label: 'Menu' },
  { href: '/about', label: 'About' },
  { href: '/track', label: 'Track Order' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar() {
  const pathname = usePathname();
  const { itemCount, isHydrated } = useCart();
  const { openCart } = useCartUI();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full bg-darkBrown text-textOnDark border-b border-textOnDark/15">
      <div className="mx-auto flex h-[72px] max-w-content items-center justify-between px-5 tablet:px-[30px]">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
          onClick={() => setMobileOpen(false)}
        >
          <img
            src="/images/logo.png"
            alt="Fizz & Brew"
            className="h-9 w-auto object-contain"
          />
          <span className="font-heading text-base tracking-wide text-textOnDark uppercase">
            Fizz &amp; Brew
          </span>
        </Link>

        {/* Desktop / Tablet Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden tablet:flex items-center gap-7"
        >
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === '/'
                ? pathname === '/'
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`nav-link-underline font-label text-lg uppercase tracking-wider py-2 transition-colors ${
                  isActive ? 'text-primary' : 'text-textOnDark hover:text-primary'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 tablet:gap-3">
          <button
            type="button"
            onClick={openCart}
            aria-label={`Open cart${isHydrated && itemCount > 0 ? ` with ${itemCount} items` : ''}`}
            className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-pill border border-textOnDark/25 px-3.5 text-textOnDark hover:border-primary hover:text-primary transition-colors"
          >
            <ShoppingBag className="h-5 w-5" />
            <span className="hidden tablet:inline font-label text-base uppercase tracking-wider">
              Cart
            </span>
            {isHydrated && itemCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-pill bg-primary px-1.5 font-label text-xs text-darkBrown">
                {itemCount}
              </span>
            )}
          </button>

          <Link
            href="/menu"
            className="hidden tablet:inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-6 font-label text-base uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark"
          >
            Order Now
          </Link>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="inline-flex tablet:hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-textOnDark/25 text-textOnDark hover:border-primary hover:text-primary transition-colors"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileOpen && (
        <div className="tablet:hidden border-t border-textOnDark/15 bg-deepBrown px-5 py-4">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-faq px-3 font-label text-xl uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'bg-darkBrown text-primary'
                      : 'text-textOnDark hover:bg-darkBrown/60'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link
              href="/menu"
              onClick={() => setMobileOpen(false)}
              className="mt-3 flex min-h-[48px] items-center justify-center rounded-pill bg-primary px-6 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors hover:bg-textOnDark"
            >
              Order Now
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
