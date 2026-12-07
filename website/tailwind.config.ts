import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        white: '#FAF0DC',
        primary: '#E2B86B',
        textOnDark: '#F5E8CE',
        darkBrown: '#3B2314',
        deepBrown: '#2A170B',
        warmWhite: '#F3E4C8',
        hairline: '#D9C7AA',
        ribbonBand: '#2A170B',
        ribbonText: '#F5E8CE',
      },
      fontFamily: {
        heading: ['var(--font-boldonse)', 'sans-serif'],
        label: ['var(--font-bayon)', 'sans-serif'],
        body: ['var(--font-cabin-condensed)', 'sans-serif'],
      },
      screens: {
        tablet: '810px',
        desktop: '1440px',
      },
      borderRadius: {
        card: '16px',
        pill: '100px',
        faq: '8px',
      },
      maxWidth: {
        content: '1280px',
        block: '960px',
        faq: '820px',
        headingBlock: '580px',
      },
      boxShadow: {
        none: 'none',
      },
    },
  },
  plugins: [],
};

export default config;
