import { getIndexItems, liveDataOnly } from '@/lib/content/repo';
import { abs, SITE_DESCRIPTION } from '@/lib/seo';
import { FORMAT_LABEL } from '@/lib/content/types';

export const revalidate = 3600;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const IMG: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', gif: 'image/gif', png: 'image/png', avif: 'image/avif' };

/** RSS 2.0 com os 50 mais novos: agregadores, leitores de notícias e IAs acham o que é novo. */
export async function GET() {
  await liveDataOnly();
  const items = (await getIndexItems()).slice(0, 50);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>POPTime</title>
<link>${abs('/')}</link>
<description>${esc(SITE_DESCRIPTION)}</description>
<language>pt-BR</language>
<atom:link href="${abs('/feed.xml')}" rel="self" type="application/rss+xml"/>
${items[0] ? `<lastBuildDate>${new Date(items[0].updatedAt || items[0].publishedAt).toUTCString()}</lastBuildDate>` : ''}
${items.map((i) => `<item>
<title>${esc(i.title)}</title>
<link>${abs('/' + i.slug)}</link>
<guid isPermaLink="true">${abs('/' + i.slug)}</guid>
<pubDate>${new Date(i.publishedAt).toUTCString()}</pubDate>
<category>${esc(FORMAT_LABEL[i.format])}</category>
${i.description ? `<description>${esc(i.description)}</description>` : ''}
${i.image ? `<enclosure url="${esc(abs(i.image))}" type="${IMG[i.image.split('.').pop() || ''] || 'image/jpeg'}" length="0"/>` : ''}
</item>`).join('\n')}
</channel>
</rss>`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
