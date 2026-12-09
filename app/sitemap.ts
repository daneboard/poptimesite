import type { MetadataRoute } from 'next';
import { getFeedData, liveDataOnly } from '@/lib/content/repo';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await liveDataOnly();
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const data = await getFeedData();
  const items = data.items.filter((i) => i.format !== 'ad').map((i) => ({
    url: `${site}/${'slug' in i ? i.slug : ''}`,
    lastModified: 'publishedAt' in i ? i.publishedAt : undefined,
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }));
  return [{ url: site + '/', changeFrequency: 'hourly', priority: 1 }, ...items, { url: site + '/privacidade', priority: 0.1 }];
}
