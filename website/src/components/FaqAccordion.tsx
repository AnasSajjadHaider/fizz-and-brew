'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface FaqItem {
  question: string;
  answer: string;
}

const DEFAULT_FAQS: FaqItem[] = [
  {
    question: 'DO YOU OFFER TAKEAWAY AND GRAB-AND-GO ORDERS?',
    answer:
      'Yes! Order ahead online for quick counter pickup and enjoy your favorite drink on the go.',
  },
  {
    question: 'CAN I ORDER ONLINE FOR PICKUP OR DELIVERY?',
    answer:
      'Yes! Order directly from our menu for express pickup or doorstep delivery.',
  },
  {
    question: 'DO YOU OFFER COMPLIMENTARY WI-FI AT THE CAFE?',
    answer:
      'Yes, enjoy cozy seating and complimentary high-speed Wi-Fi all day.',
  },
  {
    question: 'WHAT ARE YOUR OPENING HOURS?',
    answer:
      'We are open all 7 days from 9:00 AM to 3:00 AM.',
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
            className={`rounded-faq border overflow-hidden transition-all duration-200 ${
              isOpen
                ? 'border-[#C5A274] bg-gradient-to-b from-[#FCF6EA] to-[#F6EBD7] shadow-[0_10px_24px_-10px_rgba(42,23,11,0.16)]'
                : 'border-[#DCC6A8] bg-[#FBF4E6] shadow-[0_3px_10px_-4px_rgba(42,23,11,0.08)] hover:border-[#C9AC84]'
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full min-h-[52px] items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FFF9EE]/70"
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
