import type { Metadata } from 'next';
import { Bayon, Boldonse, Cabin_Condensed, Montserrat } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { CartUIProvider } from '@/context/CartUIContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { CartDrawer } from '@/components/CartDrawer';
import { BrewBuddy } from '@/components/BrewBuddy';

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

const montserrat = Montserrat({
  weight: ['700', '800'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-montserrat',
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
      className={`${boldonse.variable} ${bayon.variable} ${cabinCondensed.variable} ${montserrat.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-white text-darkBrown font-body antialiased overflow-x-clip">
        <CartProvider>
          <CartUIProvider>
            <Navbar />
            <main className="flex-1 pt-[68px]">{children}</main>
            <Footer />
            <CartDrawer />
            <BrewBuddy />
          </CartUIProvider>
        </CartProvider>
      </body>
    </html>
  );
}
