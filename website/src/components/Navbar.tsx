'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/#menu', label: 'Menu' },
  { href: '/track', label: 'Track Order' },
  { href: '/contact', label: 'Contact' },
];

export function Navbar() {
  const pathname = usePathname();
  const { itemCount, isHydrated } = useCart();
  const { openCart } = useCartUI();
  const [mobileOpen, setMobileOpen] = useState(false);

  useBodyScrollLock(mobileOpen);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 top-[68px] z-30 bg-deepBrown/40 touch-none tablet:hidden cursor-default"
        />
      )}
      <header className="fixed top-0 inset-x-0 z-40 w-full bg-darkBrown/95 backdrop-blur-md text-textOnDark border-b border-primary/15 shadow-[0_6px_24px_-6px_rgba(20,9,3,0.35)]">
      <div className="mx-auto flex h-[68px] max-w-content items-center justify-between px-5 tablet:px-[30px]">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex min-h-[40px] items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
          onClick={() => setMobileOpen(false)}
        >
          <img
            src="/images/logo-mark-cream.png"
            alt="Fizz & Brew"
            className="h-7 w-auto object-contain"
          />
          <span className="font-label text-lg tracking-[0.08em] text-textOnDark uppercase">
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
                className={`nav-link-underline font-label text-sm uppercase tracking-[0.14em] py-1 transition-colors ${
                  isActive ? 'text-primary' : 'text-textOnDark hover:text-primary'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              openCart();
            }}
            aria-label={`Open cart${isHydrated && itemCount > 0 ? ` with ${itemCount} items` : ''}`}
            className="relative inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1 rounded-pill border border-textOnDark/25 px-2 text-textOnDark hover:border-primary hover:text-primary transition-colors"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {isHydrated && itemCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-pill bg-primary px-1 font-label text-[10px] text-darkBrown">
                {itemCount}
              </span>
            )}
          </button>

          <Link
            href="/#menu"
            className="hidden tablet:inline-flex h-[30px] items-center justify-center rounded-pill bg-primary px-4 font-label text-xs uppercase tracking-[0.12em] text-darkBrown transition-colors duration-300 hover:bg-textOnDark"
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
        <div className="tablet:hidden border-t border-textOnDark/15 bg-deepBrown px-5 py-4 max-h-[calc(100dvh-68px)] overflow-y-auto overscroll-contain">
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
              href="/#menu"
              onClick={() => setMobileOpen(false)}
              className="mt-3 flex min-h-[48px] items-center justify-center rounded-pill bg-primary px-6 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors hover:bg-textOnDark"
            >
              Order Now
            </Link>
          </nav>
        </div>
      )}
    </header>
    </>
  );
}
