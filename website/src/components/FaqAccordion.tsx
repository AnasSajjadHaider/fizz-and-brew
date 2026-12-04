'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface FaqItem {
  question: string;
  answer: string;
}

const DEFAULT_FAQS: FaqItem[] = [
  {
    question: 'How does online ordering for pickup or delivery work?',
    answer:
      'Browse our live menu, customize your drink size, milk, or fizz add-ons, and check out as a guest in under 30 seconds. Your order goes straight to our baristas, and you can track every step live.',
  },
  {
    question: 'Do I need to create an account to place an order?',
    answer:
      'No account or password is required. Just enter your name and mobile number at checkout. We save your recent order numbers locally on your device so you can check status anytime.',
  },
  {
    question: 'How do I pay for my online order?',
    answer:
      'You can pay at the pickup counter or cash on delivery when your rider arrives. Your order total, tax, and delivery fee are shown clearly before you confirm.',
  },
  {
    question: 'What if an item sells out while it is in my cart?',
    answer:
      'Our menu syncs directly with the cafe inventory. If an item sells out before you check out, we will highlight it in your cart and checkout screen so you can remove it or swap it.',
  },
  {
    question: 'Can I customize my espresso or craft soda?',
    answer:
      'Yes! Tap any item on the menu to choose your size, sweetness, extra espresso shots, oat/almond milk, or signature fizz toppings.',
  },
];

export function FaqAccordion({ items = DEFAULT_FAQS }: { items?: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mx-auto w-full max-w-faq space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={item.question}
            className="rounded-faq border border-hairline bg-warmWhite overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full min-h-[52px] items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/60"
            >
              <span className="font-label text-lg tablet:text-xl text-darkBrown tracking-wide">
                {item.question}
              </span>
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-darkBrown transition-transform duration-300 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div
              className={`faq-transition grid ${
                isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 pt-1 font-body text-base tablet:text-lg text-darkBrown/85 leading-relaxed">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
