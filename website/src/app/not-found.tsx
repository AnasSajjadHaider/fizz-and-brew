import React from 'react';
import Link from 'next/link';
import { Coffee } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="bg-white py-[80px] tablet:py-[120px]">
      <div className="mx-auto max-w-block px-5 tablet:px-[30px] text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-warmWhite border border-hairline text-darkBrown">
          <Coffee className="h-8 w-8" />
        </div>
        <p className="font-label text-lg uppercase tracking-widest text-darkBrown/70">
          404 · Page Not Found
        </p>
        <h1 className="font-heading text-4xl tablet:text-6xl uppercase text-darkBrown">
          THIS CUP SPILLED
        </h1>
        <p className="mx-auto max-w-md font-body text-lg text-darkBrown/80">
          The page you are looking for does not exist or has moved. Let&apos;s get you
          back to fresh espresso and signature fizz.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/#menu"
            className="inline-flex min-h-[48px] items-center justify-center rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
          >
            Browse Menu
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-pill border border-hairline bg-warmWhite px-7 font-label text-lg uppercase tracking-wider text-darkBrown hover:border-darkBrown transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
