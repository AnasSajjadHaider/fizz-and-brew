'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Coffee, Heart, Sparkles } from 'lucide-react';
import {
  BlockReveal,
  HeroTitleReveal,
  PhotoReveal,
  SectionHeadingReveal,
} from '@/components/motion/CoffeeMotion';

const VALUES = [
  {
    icon: Coffee,
    title: 'Precision Extraction',
    description:
      'Every espresso shot is weighed, timed, and dialed in every morning for a syrupy body and clean finish.',
  },
  {
    icon: Sparkles,
    title: 'Botanical Craft Fizz',
    description:
      'We pair freshly squeezed citrus, house-simmered syrups, and sparkling water for bright, zero-shortcut refreshers.',
  },
  {
    icon: Heart,
    title: 'Built For Community',
    description:
      'Whether you are grabbing a quick morning flat white or ordering cold brews for the whole studio, you get the same care.',
  },
];

export default function AboutPage() {
  return (
    <div className="w-full overflow-x-hidden">
      {/* Header */}
      <section className="bg-darkBrown text-textOnDark py-[60px] tablet:py-[80px] border-b border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-5">
          <p className="font-label text-base uppercase tracking-widest text-primary">
            Our Story
          </p>
          <HeroTitleReveal
            text="WHERE ESPRESSO MEETS FIZZ"
            className="font-heading text-4xl tablet:text-6xl uppercase text-textOnDark leading-tight max-w-3xl"
          />
          <p className="max-w-headingBlock font-body text-lg tablet:text-xl text-textOnDark/85 leading-relaxed">
            Fizz &amp; Brew started with a simple obsession: pairing specialty-grade
            coffee with crisp, house-crafted sparkling infusions under one roof.
          </p>
        </div>
      </section>

      {/* Main Story + Photo */}
      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] grid grid-cols-1 tablet:grid-cols-12 gap-10 items-center">
          <div className="tablet:col-span-6 space-y-5">
            <SectionHeadingReveal
              text="CRAFTED FRESH EVERY SHIFT"
              as="h2"
              className="font-heading text-3xl tablet:text-4xl uppercase text-darkBrown"
            />
            <BlockReveal rise={24}>
              <div className="space-y-4 font-body text-lg text-darkBrown/85 leading-relaxed">
                <p>
                  We roast in small batches and steep our cold brew for 18 hours so every
                  glass carries deep chocolate and caramel notes without bitterness.
                </p>
                <p>
                  On the fizz side, our baristas build sparkling tonics, yuzu coolers, and
                  signature sodas from real fruit reductions and botanicals—never artificial
                  concentrates.
                </p>
              </div>
            </BlockReveal>
            <div className="pt-2">
              <Link
                href="/menu"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
              >
                <span>Explore Live Menu</span>
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>

          <div className="tablet:col-span-6">
            <PhotoReveal className="overflow-hidden rounded-card border border-hairline bg-warmWhite">
              <img
                src="/images/about-cafe.png"
                alt="Fizz & Brew Coffee Bar"
                className="w-full h-[300px] tablet:h-[400px] object-cover"
              />
            </PhotoReveal>
          </div>
        </div>
      </section>

      {/* Ambiance Gallery */}
      <section className="bg-warmWhite border-y border-hairline py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-10">
          <div className="max-w-headingBlock space-y-2">
            <p className="font-label text-base uppercase tracking-widest text-darkBrown/70">
              The Space
            </p>
            <SectionHeadingReveal
              text="WARM, FAST, AND WELCOMING"
              as="h2"
              className="font-heading text-3xl tablet:text-4xl uppercase text-darkBrown"
            />
          </div>

          <div className="grid grid-cols-1 tablet:grid-cols-2 gap-6">
            <PhotoReveal className="overflow-hidden rounded-card border border-hairline bg-white">
              <img
                src="/images/ambiance-1.png"
                alt="Fizz & Brew Cafe Seating"
                className="w-full h-[260px] tablet:h-[340px] object-cover"
              />
            </PhotoReveal>
            <PhotoReveal delay={120} className="overflow-hidden rounded-card border border-hairline bg-white">
              <img
                src="/images/ambiance-2.png"
                alt="Fizz & Brew Espresso Counter"
                className="w-full h-[260px] tablet:h-[340px] object-cover"
              />
            </PhotoReveal>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="bg-white py-[60px] tablet:py-[80px]">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] grid grid-cols-1 tablet:grid-cols-3 gap-6">
          {VALUES.map((val, idx) => {
            const Icon = val.icon;
            return (
              <BlockReveal key={val.title} rise={24} delay={idx * 0.1}>
                <div className="h-full rounded-card border border-hairline bg-warmWhite p-6 space-y-3">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-pill bg-darkBrown text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-label text-2xl uppercase text-darkBrown">
                    {val.title}
                  </h3>
                  <p className="font-body text-base text-darkBrown/80 leading-relaxed">
                    {val.description}
                  </p>
                </div>
              </BlockReveal>
            );
          })}
        </div>
      </section>
    </div>
  );
}
