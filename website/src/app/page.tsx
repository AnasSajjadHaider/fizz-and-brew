import { HeroTitleReveal } from '@/components/motion/CoffeeMotion';
import { HeroRibbonTicker } from '@/components/motion/HeroRibbonTicker';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-darkBrown text-textOnDark flex flex-col justify-between overflow-hidden">
      <section className="mx-auto w-full max-w-content px-[20px] tablet:px-[30px] pt-[60px] tablet:pt-[80px] desktop:pt-[100px]">
        <p className="font-label text-lg tracking-wider text-primary uppercase">
          Fizz &amp; Brew
        </p>
        <HeroTitleReveal
          text="CRAFT COFFEE & SIGNATURE FIZZ"
          className="mt-4 font-heading text-4xl tablet:text-6xl desktop:text-7xl uppercase leading-tight text-textOnDark"
        />
        <p className="mt-6 max-w-headingBlock font-body text-lg text-textOnDark/90">
          Freshly pulled espresso, cold brews, and sparkling craft sodas made to order.
        </p>
      </section>

      <div className="w-full pt-8">
        <HeroRibbonTicker />
      </div>
    </main>
  );
}
