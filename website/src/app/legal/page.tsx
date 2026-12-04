import React from 'react';
import Link from 'next/link';
import { HeroTitleReveal } from '@/components/motion/CoffeeMotion';

export default function LegalPage() {
  return (
    <div className="w-full overflow-x-hidden">
      <section className="bg-darkBrown text-textOnDark py-[60px] tablet:py-[80px] border-b border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-4">
          <p className="font-label text-base uppercase tracking-widest text-primary">
            Policies
          </p>
          <HeroTitleReveal
            text="PRIVACY & TERMS"
            className="font-heading text-4xl tablet:text-6xl uppercase text-textOnDark"
          />
        </div>
      </section>

      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-block px-5 tablet:px-[30px] space-y-10">
          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <h2 className="font-heading text-2xl uppercase text-darkBrown">
              Privacy Policy
            </h2>
            <div className="space-y-3 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <p>
                Fizz &amp; Brew respects your privacy. When you place a guest order online,
                we collect only the details needed to prepare and fulfill your order: your
                name, mobile phone number, and (for delivery orders) your delivery address
                and notes.
              </p>
              <p>
                Your active cart, recent order numbers, and saved guest details are stored
                locally in your browser&apos;s <code>localStorage</code> for convenience so you
                do not need to create an account or remember a password.
              </p>
              <p>
                We do not sell or rent your phone number or order history to third parties.
              </p>
            </div>
          </div>

          <div
            id="terms"
            className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4"
          >
            <h2 className="font-heading text-2xl uppercase text-darkBrown">
              Terms of Service
            </h2>
            <div className="space-y-3 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <p>
                All menu prices, taxes, and flat delivery fees are displayed in Pakistani
                Rupees (PKR) before you submit your order. Menu availability syncs directly
                with our live cafe inventory.
              </p>
              <p>
                Orders are subject to active cafe shift hours. If an item becomes
                unavailable or an order cannot be fulfilled, our team will update your
                tracking status with a reason and you may contact the cafe directly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/menu"
              className="inline-flex min-h-[44px] items-center justify-center rounded-pill bg-primary px-6 font-label text-base uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
            >
              Back to Menu
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center justify-center rounded-pill border border-hairline bg-warmWhite px-6 font-label text-base uppercase tracking-wider text-darkBrown hover:border-darkBrown transition-colors"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
