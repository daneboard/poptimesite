import type { MetadataRoute } from 'next';
import { getIndexItems, liveDataOnly } from '@/lib/content/repo';
import { abs } from '@/lib/seo';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await liveDataOnly();
  const items = (await getIndexItems()).map((i) => ({
    url: abs('/' + i.slug),
    lastModified: i.updatedAt || i.publishedAt,
    changeFrequency: 'daily' as const,
    priority: 0.8,
    ...(i.image ? { images: [abs(i.image)] } : null),
  }));
  return [{ url: abs('/'), changeFrequency: 'hourly', priority: 1 }, ...items, { url: abs('/privacidade'), priority: 0.1 }];
}
