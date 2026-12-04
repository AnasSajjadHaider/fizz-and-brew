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
        primary: '#F5BD03',
        textOnDark: '#FEEBB4',
        darkBrown: '#46291D',
        deepBrown: '#381D12',
        warmWhite: '#F8F5F1',
        hairline: '#E4DFDD',
        ribbonBand: '#3D180A',
        ribbonText: '#FFE7AD',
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
