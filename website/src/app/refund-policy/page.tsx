import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroTitleReveal } from '@/components/motion/CoffeeMotion';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy | Fizz & Brew',
  description:
    'Refund and cancellation terms for online pickup and delivery orders at Fizz & Brew, Karachi.',
};

export default function RefundPolicyPage() {
  return (
    <div className="w-full overflow-x-hidden">
      <section className="bg-darkBrown text-textOnDark py-[60px] tablet:py-[80px] border-b border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-4">
          <p className="font-label text-base uppercase tracking-widest text-primary">
            Policies
          </p>
          <HeroTitleReveal
            text="REFUND & CANCELLATION POLICY"
            className="font-label text-4xl tablet:text-6xl uppercase tracking-wide text-textOnDark leading-tight"
          />
        </div>
      </section>

      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-block px-5 tablet:px-[30px] space-y-8">
          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <div className="grid grid-cols-1 tablet:grid-cols-2 gap-2 font-body text-sm tablet:text-base text-darkBrown/80 border-b border-hairline pb-4">
              <p>
                <strong className="text-darkBrown">Effective Date:</strong> December 2026
              </p>
              <p>
                <strong className="text-darkBrown">Business Name:</strong> Fizz &amp; Brew
              </p>
              <p>
                <strong className="text-darkBrown">Location:</strong> Gulshan-e-Iqbal, Block 2,
                Karachi, Pakistan
              </p>
              <p>
                <strong className="text-darkBrown">Contact:</strong>{' '}
                <a href="tel:+923110044032" className="underline hover:text-darkBrown">
                  +92 311 0044032
                </a>{' '}
                |{' '}
                <Link href="/" className="underline hover:text-darkBrown">
                  www.fizzandbrew.com
                </Link>
              </p>
            </div>
            <p className="font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              At Fizz &amp; Brew, every coffee, craft soda, frappe, and dessert is freshly prepared
              to order. Because our products are perishable food and beverage items, please review
              our cancellation and refund terms below before placing an online order for pickup or
              delivery.
            </p>
          </div>

          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <h2 className="font-label text-2xl uppercase tracking-wide text-darkBrown">
              1. Order Cancellations
            </h2>
            <ul className="list-disc pl-5 space-y-3 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <li>
                <strong className="text-darkBrown">Before Preparation Begins:</strong> You may
                cancel your online order for a full refund within 2 minutes of placing it, provided
                your order status on our Live Barista Queue has not yet moved to
                &ldquo;Preparing&rdquo; or &ldquo;Brewing.&rdquo; To cancel immediately, call us at{' '}
                <a href="tel:+923110044032" className="underline font-medium text-darkBrown">
                  +92 311 0044032
                </a>
                .
              </li>
              <li>
                <strong className="text-darkBrown">Once Preparation Has Started:</strong> Because
                our baristas craft each beverage fresh upon order confirmation, orders cannot be
                canceled or refunded once preparation has begun or after a delivery rider has been
                dispatched.
              </li>
            </ul>
          </div>

          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <h2 className="font-label text-2xl uppercase tracking-wide text-darkBrown">
              2. Damaged, Incorrect, or Missing Items
            </h2>
            <p className="font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              We take pride in quality and accuracy. However, if you receive an incorrect item, a
              missing item, or a beverage that spilled due to packaging failure during delivery:
            </p>
            <ol className="list-decimal pl-5 space-y-2.5 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <li>
                Contact us within 30 minutes of receiving your order via phone or WhatsApp at{' '}
                <a
                  href="https://wa.me/923110044032"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-medium text-darkBrown"
                >
                  +92 311 0044032
                </a>
                .
              </li>
              <li>Share your Order ID along with a clear photo of the item(s) received.</li>
              <li>
                Upon verification, we will gladly offer either a free replacement on your next
                visit/delivery or a full/partial refund for the affected item(s).
              </li>
            </ol>
          </div>

          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <h2 className="font-label text-2xl uppercase tracking-wide text-darkBrown">
              3. Non-Refundable Situations
            </h2>
            <p className="font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              Refunds or replacements cannot be issued in the following cases:
            </p>
            <ul className="list-disc pl-5 space-y-2.5 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <li>
                Orders that are not picked up within 45 minutes of the scheduled pickup time (as
                beverage temperature and quality naturally degrade).
              </li>
              <li>
                Failed deliveries caused by an incorrect address, unreachable phone number, or
                customer unavailability at the delivery location.
              </li>
              <li>
                Subjective taste preferences (e.g., sweetness or espresso strength) when the item
                was prepared accurately according to your selected order options.
              </li>
            </ul>
          </div>

          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <h2 className="font-label text-2xl uppercase tracking-wide text-darkBrown">
              4. Refund Processing &amp; Timelines
            </h2>
            <ul className="list-disc pl-5 space-y-3 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <li>
                <strong className="text-darkBrown">
                  Digital Payments (Visa, Mastercard, PayPak, Raast, JazzCash, Easypaisa):
                </strong>{' '}
                Approved refunds are processed back to your original payment method via our payment
                gateway partner (PayFast). Once initiated by Fizz &amp; Brew, refunds typically
                reflect in your bank account or mobile wallet within 5 to 7 working days, depending
                on your issuing bank&rsquo;s processing schedule.
              </li>
              <li>
                <strong className="text-darkBrown">Cash / Counter Orders:</strong> Approved refunds
                for cash orders can be collected directly at our Gulshan-e-Iqbal Block 2 outlet or
                transferred via Raast within 24 hours.
              </li>
            </ul>
          </div>

          <div className="rounded-card border border-hairline bg-warmWhite p-6 tablet:p-8 space-y-4">
            <h2 className="font-label text-2xl uppercase tracking-wide text-darkBrown">
              5. Need Help?
            </h2>
            <p className="font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              For any questions regarding an active order or refund request, reach out to our team
              during operating hours (All Days: 9:00 AM – 3:00 AM):
            </p>
            <ul className="list-disc pl-5 space-y-2 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
              <li>
                <strong className="text-darkBrown">Phone / WhatsApp:</strong>{' '}
                <a
                  href="https://wa.me/923110044032"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-medium text-darkBrown"
                >
                  +92 311 0044032
                </a>
              </li>
              <li>
                <strong className="text-darkBrown">Cafe Address:</strong> Gulshan-e-Iqbal, Block 2,
                Karachi, Pakistan
              </li>
            </ul>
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
              href="/legal"
              className="inline-flex min-h-[44px] items-center justify-center rounded-pill border border-hairline bg-warmWhite px-6 font-label text-base uppercase tracking-wider text-darkBrown hover:border-darkBrown transition-colors"
            >
              Privacy &amp; Terms
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

