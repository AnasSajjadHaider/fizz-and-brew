import { fetchWebsiteMenu, type WebsiteCategoryDTO } from '@/lib/api';
import { HomeClient } from '@/components/HomeClient';

export const revalidate = 60;

export default async function HomePage() {
  let categories: WebsiteCategoryDTO[] = [];
  let fetchFailed = false;
  let tickerItems: string[] = [];

  try {
    const menu = await fetchWebsiteMenu({ next: { revalidate: 60 } });
    categories = menu.categories;
    const available = menu.categories
      .flatMap((cat) => cat.products)
      .filter((prod) => prod.isAvailable);
    tickerItems = available
      .map((prod) => prod.name.trim().toUpperCase())
      .filter((name, idx, arr) => name.length > 0 && arr.indexOf(name) === idx)
      .slice(0, 12);
  } catch {
    categories = [];
    fetchFailed = true;
    tickerItems = [];
  }

  return (
    <HomeClient
      initialCategories={categories}
      initialFetchFailed={fetchFailed}
      tickerItems={tickerItems}
    />
  );
}
