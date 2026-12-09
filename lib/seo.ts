import { createElement } from 'react';
import { env } from '@/lib/env';
import { FORMAT_LABEL, type ContentCard, type Media } from '@/lib/content/types';

export const abs = (p: string) => new URL(p, env.siteUrl).toString();

export const SITE_DESCRIPTION = 'Cultura pop em cards: guides, enquetes, quiz, rankings e opinião sobre música, realities, cinema e internet. Sem cadastro.';

export function siteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': abs('/#org'), name: 'POPTime', url: abs('/'), logo: { '@type': 'ImageObject', url: abs('/icon-512.png'), width: 512, height: 512 } },
      { '@type': 'WebSite', '@id': abs('/#site'), name: 'POPTime', url: abs('/'), inLanguage: 'pt-BR', description: SITE_DESCRIPTION, publisher: { '@id': abs('/#org') } },
    ],
  };
}

/** Imagem parada de uma mídia (GIF/vídeo/YouTube: o pôster). */
function still(m?: Media): string | undefined {
  if (!m) return undefined;
  if (m.kind === 'gif' || m.video || m.youtube) return m.poster || m.src;
  return m.src || m.poster;
}

/** Capa de qualquer formato: a mídia principal ou a primeira imagem que aparecer no conteúdo. */
export function coverOf(c: ContentCard): string | undefined {
  const main = still((c as { media?: Media }).media) || still((c as { hero?: Media }).hero);
  if (main) return main;
  const seen = new Set<unknown>();
  const walk = (v: unknown, d: number): string | undefined => {
    if (!v || typeof v !== 'object' || d > 5 || seen.has(v)) return undefined;
    seen.add(v);
    if (Array.isArray(v)) { for (const x of v) { const r = walk(x, d + 1); if (r) return r; } return undefined; }
    const o = v as Record<string, unknown>;
    if (typeof o.kind === 'string' && (typeof o.src === 'string' || typeof o.poster === 'string')) return still(o as unknown as Media);
    for (const k of ['pages', 'a', 'questions', 'options', 'items', 'media']) { const r = walk(o[k], d + 1); if (r) return r; }
    return undefined;
  };
  return walk(c, 0);
}

const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');

/** Descrição para buscadores: a de SEO, a linha fina, o primeiro parágrafo ou um resumo do formato. */
export function describe(c: ContentCard): string {
  if (c.seoDescription?.trim()) return cut(c.seoDescription.trim(), 170);
  const dek = (c as { dek?: string }).dek?.trim();
  if (dek) return cut(dek, 170);
  const p = (c as { body?: { type: string; text?: string }[] }).body?.find((b) => b.type === 'p' && b.text?.trim())?.text?.trim();
  if (p) return cut(p, 170);
  const bullets = (c as { bullets?: string[] }).bullets?.filter(Boolean);
  if (bullets?.length) return cut(bullets.join(' · '), 170);
  // guide: o texto do primeiro capítulo
  const page = (c as { pages?: { text?: string; title?: string }[] }).pages?.find((x) => x.text?.trim());
  if (page?.text) return cut(page.text.trim(), 170);
  // votações: as opções
  const labels = (c as { poll?: { labels?: string[] } }).poll?.labels?.filter(Boolean);
  if (labels?.length) return cut(`${c.title} Vote sem cadastro: ${labels.join(', ')}.`, 170);
  const q = (c as { questions?: { q?: string }[] }).questions?.[0]?.q;
  if (q) return cut(`${c.title}: ${q}`, 170);
  const fmt = FORMAT_LABEL[c.format];
  const kick = c.kicker && !c.kicker.toLowerCase().startsWith(fmt.toLowerCase()) ? ` · ${c.kicker}` : '';
  return cut(`${c.title}${kick}. ${fmt} no POPTime, cultura pop sem cadastro.`, 170);
}

export function contentJsonLd(c: ContentCard) {
  const type = c.format === 'materia' || c.format === 'flash' ? 'NewsArticle' : 'Article';
  const img = coverOf(c);
  const url = abs('/' + c.slug);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': type,
        '@id': url + '#conteudo',
        headline: cut(c.seoTitle || c.title, 110),
        description: describe(c),
        datePublished: c.publishedAt,
        dateModified: c.updatedAt || c.publishedAt,
        inLanguage: 'pt-BR',
        url,
        mainEntityOfPage: url,
        articleSection: FORMAT_LABEL[c.format],
        keywords: c.keywords.length ? c.keywords.join(', ') : undefined,
        image: img ? [abs(img)] : [abs('/icon-512.png')],
        isAccessibleForFree: true,
        author: c.authors.length
          ? c.authors.map((a) => ({ '@type': 'Person', name: a.name }))
          : [{ '@type': 'Organization', name: 'POPTime', url: abs('/') }],
        publisher: { '@type': 'Organization', '@id': abs('/#org'), name: 'POPTime', logo: { '@type': 'ImageObject', url: abs('/icon-512.png'), width: 512, height: 512 } },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'POPTime', item: abs('/') },
          { '@type': 'ListItem', position: 2, name: c.title, item: url },
        ],
      },
    ],
  };
}

/** <script type="application/ld+json"> com escape de "<" (evita quebrar o HTML). */
export function JsonLd({ data }: { data: unknown }) {
  return createElement('script', {
    type: 'application/ld+json',
    dangerouslySetInnerHTML: { __html: JSON.stringify(data).replace(/</g, '\\u003c') },
  });
}
