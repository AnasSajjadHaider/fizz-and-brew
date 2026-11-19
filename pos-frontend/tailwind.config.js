import path from 'path';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    './pos-frontend/index.html',
    './pos-frontend/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        cafe: {
          bg: '#FAF7F2',
          black: '#111111',
          grey: '#71717A',
          border: '#E4E0D7',
          surface: '#FFFFFF',
          hover: '#F2EFE9',
        },
      },
    },
  },
  plugins: [],
};
