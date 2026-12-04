import { fetchWebsiteMenu, type WebsiteCategoryDTO } from '@/lib/api';
import { MenuClient } from '@/components/MenuClient';

export const revalidate = 60;

export default async function MenuPage() {
  let categories: WebsiteCategoryDTO[] = [];
  let fetchFailed = false;

  try {
    const res = await fetchWebsiteMenu({ next: { revalidate: 60 } });
    categories = res.categories;
  } catch {
    fetchFailed = true;
  }

  return <MenuClient initialCategories={categories} initialFetchFailed={fetchFailed} />;
}
