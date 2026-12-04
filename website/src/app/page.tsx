import { fetchWebsiteMenu, type WebsiteProductDTO } from '@/lib/api';
import { HomeClient } from '@/components/HomeClient';

export const revalidate = 60;

export default async function HomePage() {
  let featuredProducts: WebsiteProductDTO[] = [];

  try {
    const menu = await fetchWebsiteMenu({ next: { revalidate: 60 } });
    featuredProducts = menu.categories
      .flatMap((cat) => cat.products)
      .filter((prod) => prod.isAvailable)
      .slice(0, 6);
  } catch {
    featuredProducts = [];
  }

  return <HomeClient featuredProducts={featuredProducts} />;
}
