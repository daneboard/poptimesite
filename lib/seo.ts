import { createElement } from 'react';
import { env } from '@/lib/env';
import type { ContentCard, Media } from '@/lib/content/types';

const abs = (p: string) => new URL(p, env.siteUrl).toString();

export function siteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': abs('/#org'), name: 'POPTime', url: abs('/'), logo: abs('/icon-512.png') },
      {
        '@type': 'WebSite', '@id': abs('/#site'), name: 'POPTime', url: abs('/'), inLanguage: 'pt-BR', publisher: { '@id': abs('/#org') },
        potentialAction: { '@type': 'SearchAction', target: abs('/?q={search_term_string}'), 'query-input': 'required name=search_term_string' },
      },
    ],
  };
}

function imageOf(m?: Media): string | undefined {
  return m?.src ? abs(m.src) : m?.poster ? abs(m.poster) : undefined;
}

export function contentJsonLd(c: ContentCard) {
  const media = 'media' in c ? (c as { media?: Media }).media : undefined;
  const type = c.format === 'materia' || c.format === 'flash' ? 'NewsArticle' : 'Article';
  return {
    '@context': 'https://schema.org',
    '@type': type,
    headline: c.seoTitle || c.title,
    description: c.seoDescription,
    datePublished: c.publishedAt,
    dateModified: c.publishedAt,
    inLanguage: 'pt-BR',
    mainEntityOfPage: abs('/' + c.slug),
    image: imageOf(media) ? [imageOf(media)] : [abs('/icon-512.png')],
    author: c.authors.length
      ? c.authors.map((a) => ({ '@type': 'Person', name: a.name, url: abs('/autor/' + a.slug) }))
      : [{ '@type': 'Organization', name: 'POPTime', url: abs('/') }],
    publisher: { '@type': 'Organization', name: 'POPTime', logo: { '@type': 'ImageObject', url: abs('/icon-512.png') } },
  };
}

/** <script type="application/ld+json"> com escape de "<" (evita quebrar o HTML). */
export function JsonLd({ data }: { data: unknown }) {
  return createElement('script', {
    type: 'application/ld+json',
    dangerouslySetInnerHTML: { __html: JSON.stringify(data).replace(/</g, '\\u003c') },
  });
}
