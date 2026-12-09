import type { Metadata } from 'next';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { isAdminKey, painelHref } from '@/lib/painel/key';
import { FeedPage } from '@/components/app/FeedPage';
import { getContentBySlug, getFeedData, getRedirectSlug } from '@/lib/content/repo';
import { contentJsonLd, coverOf, describe, JsonLd } from '@/lib/seo';
import type { ContentCard, FeedData } from '@/lib/content/types';

export const revalidate = 3600;
export const dynamicParams = true;
// gera sob demanda e guarda em cache (ISR), invalidado pela tag do conteúdo
export async function generateStaticParams() { return []; }

type Params = { params: Promise<{ slug: string }> };

async function find(slug: string): Promise<{ data: FeedData; item: ContentCard } | null> {
  const data = await getFeedData();
  const item = (data.items.find((i) => i.format !== 'ad' && i.slug === slug) as ContentCard | undefined) || (await getContentBySlug(slug));
  return item ? { data, item } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const r = await find(slug);
  if (!r) return { title: 'Não encontrado', robots: { index: false } };
  const { item } = r;
  const img = coverOf(item);
  const description = describe(item);
  const images = img ? [{ url: img, alt: item.title }] : [{ url: '/icon-512.png', width: 512, height: 512, alt: 'POPTime' }];
  return {
    title: { absolute: item.seoTitle || `${item.title} | POPTime` },
    description,
    keywords: item.keywords.length ? item.keywords : undefined,
    alternates: { canonical: '/' + item.slug, types: { 'application/rss+xml': [{ url: '/feed.xml', title: 'POPTime' }] } },
    openGraph: {
      type: 'article', title: item.title, description, url: '/' + item.slug,
      publishedTime: item.publishedAt, modifiedTime: item.updatedAt || item.publishedAt,
      authors: item.authors.map((a) => a.name), section: item.kicker || undefined, tags: item.keywords,
      images,
    },
    twitter: { card: 'summary_large_image', title: item.title, description, images: images.map((i) => i.url) },
  };
}

/** Permalink: o mesmo app, começando por este card (matéria já aberta) e
 *  seguindo na editoria do post — quem abre um link compartilhado continua
 *  arrastando dentro da mesma categoria. */
export default async function ContentPage({ params }: Params) {
  const { slug } = await params;
  if (isAdminKey(slug)) redirect(painelHref(slug, 'inicio')); // /{ADMIN_PATH} abre o painel
  const r = await find(slug);
  if (!r) {
    // endereço antigo de um post que mudou de slug: 301 para o atual (links compartilhados não quebram)
    const to = await getRedirectSlug(slug);
    if (to) permanentRedirect('/' + to);
    notFound();
  }
  const { data, item } = r;
  const items = [item, ...data.items.filter((i) => i.id !== item.id)];
  const pills = data.settings.pills.filter((p) => p.visible && p.key !== 'all').map((p) => p.key as string);
  const cat = item.cats.find((c) => c !== 'alta' && pills.includes(c)) || item.cats.find((c) => pills.includes(c));
  return (
    <>
      <JsonLd data={contentJsonLd(item)} />
      <FeedPage data={{ ...data, items }} openId={item.format === 'materia' ? item.id : undefined} initialCat={cat}
        shared={{ id: item.id, homeIndex: data.items.findIndex((i) => i.id === item.id) }} />
    </>
  );
}
