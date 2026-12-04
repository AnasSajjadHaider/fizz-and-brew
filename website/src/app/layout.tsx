import type { Metadata } from 'next';
import { Bayon, Boldonse, Cabin_Condensed } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/context/CartContext';

const boldonse = Boldonse({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-boldonse',
});

const bayon = Bayon({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-bayon',
});

const cabinCondensed = Cabin_Condensed({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-cabin-condensed',
});

export const metadata: Metadata = {
  title: 'Fizz & Brew — Specialty Coffee & Craft Sodas',
  description:
    'Order handcrafted espresso, cold brew, and signature fizzy drinks online for pickup or delivery from Fizz & Brew.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${boldonse.variable} ${bayon.variable} ${cabinCondensed.variable}`}
    >
      <body className="min-h-screen bg-white text-darkBrown font-body antialiased">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
