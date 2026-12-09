import type { MetadataRoute } from 'next';
import { getPublishedSlugs, liveDataOnly } from '@/lib/content/repo';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await liveDataOnly();
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const items = (await getPublishedSlugs()).map((i) => ({
    url: `${site}/${i.slug}`,
    lastModified: i.publishedAt,
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }));
  return [{ url: site + '/', changeFrequency: 'hourly', priority: 1 }, ...items, { url: site + '/privacidade', priority: 0.1 }];
}
