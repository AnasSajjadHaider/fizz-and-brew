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
          bg: '#F5EFEB',        // Soft Warm Cafe Cream canvas (from Fizz & Brew menu)
          dark: '#2B150C',      // Deep Espresso Roast Chocolate Brown (from menu center)
          black: '#2B150C',     // Mapped to dark espresso chocolate brown
          mocha: '#4A2A1A',     // Rich Mocha Brown
          caramel: '#966A46',   // Warm golden caramel / toffee
          latte: '#C5A582',     // Sandy latte froth
          border: '#DFD5C6',    // Warm cafe border
          surface: '#FFFFFF',   // Crisp pure white cards
          hover: '#EAE1D5',     // Soft hover cream
          grey: '#7A6B63',      // Warm muted coffee slate text
        },
      },
    },
  },
  plugins: [],
};
