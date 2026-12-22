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
            className="font-label text-4xl tablet:text-6xl uppercase tracking-wide text-textOnDark"
          />
        </div>
      </section>

      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-block px-5 tablet:px-[30px] space-y-10">
          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <h2 className="font-label text-2xl uppercase tracking-wide text-darkBrown">
              Privacy Policy
            </h2>
            <div className="space-y-3 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <p>
                We only ask for your name, phone number, and delivery address so we can
                prepare and deliver your order smoothly.
              </p>
              <p>
                We never sell or share your personal details with anyone outside Fizz &amp; Brew.
              </p>
            </div>
          </div>

          <div
            id="terms"
            className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4"
          >
            <h2 className="font-label text-2xl uppercase tracking-wide text-darkBrown">
              Terms of Service
            </h2>
            <div className="space-y-3 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <p>
                All prices and delivery charges are shown clearly in PKR before you confirm
                your order.
              </p>
              <p>
                Orders are freshly prepared during our daily cafe hours (9:00 AM – 3:00 AM).
                If an item is unavailable, our team will reach out right away.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/#menu"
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
            <Link
              href="/refund-policy"
              className="inline-flex min-h-[44px] items-center justify-center rounded-pill border border-hairline bg-warmWhite px-6 font-label text-base uppercase tracking-wider text-darkBrown hover:border-darkBrown transition-colors"
            >
              Refund Policy
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
