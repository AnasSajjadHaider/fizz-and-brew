import { fetchWebsiteMenu, type WebsiteProductDTO } from '@/lib/api';
import { HomeClient } from '@/components/HomeClient';

export const revalidate = 60;

export default async function HomePage() {
  let featuredProducts: WebsiteProductDTO[] = [];
  let tickerItems: string[] = [];

  try {
    const menu = await fetchWebsiteMenu({ next: { revalidate: 60 } });
    const available = menu.categories
      .flatMap((cat) => cat.products)
      .filter((prod) => prod.isAvailable);
    featuredProducts = available.slice(0, 6);
    tickerItems = available
      .map((prod) => prod.name.trim().toUpperCase())
      .filter((name, idx, arr) => name.length > 0 && arr.indexOf(name) === idx)
      .slice(0, 12);
  } catch {
    featuredProducts = [];
    tickerItems = [];
  }

  return <HomeClient featuredProducts={featuredProducts} tickerItems={tickerItems} />;
}
