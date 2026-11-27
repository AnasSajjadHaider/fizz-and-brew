import React from 'react';

interface FooterProps {
  className?: string;
}

export const Footer: React.FC<FooterProps> = ({ className = '' }) => {
  const year = new Date().getFullYear();

  return (
    <footer
      className={`w-full shrink-0 border-t border-cafe-mocha/40 bg-cafe-black text-[#EAE1D5]/80 px-4 py-2 select-none ${className}`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] text-center">
        <span>
          &copy; {year} <strong className="font-bold text-white">Fizz &amp; Brew</strong>. All rights reserved.
        </span>
        <span className="text-[#C5A582]/50 hidden sm:inline">·</span>
        <span>
          Developed by{' '}
          <a
            href="https://systemsten.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#C5A582] hover:text-white underline decoration-[#C5A582]/40 underline-offset-2 transition-colors"
          >
            systemsten
          </a>
        </span>
        <span className="text-[#C5A582]/50">·</span>
        <a
          href="tel:+923282790838"
          className="font-mono tabular-nums font-semibold text-white hover:text-[#C5A582] transition-colors"
        >
          +92 328 2790838
        </a>
      </div>
    </footer>
  );
};
