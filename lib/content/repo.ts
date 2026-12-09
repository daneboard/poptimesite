import 'server-only';
import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';
import { publicFromDb } from '@/lib/env';
import { assembleFeed } from './feed';
import { SEED_FEED, SEED_FEED_AD, SEED_ITEMS } from './seed';
import type { ContentCard, FeedData, IndexItem } from './types';
import { coverOf, describe } from '@/lib/seo';
import { listPublishedFromDb, loadFeedFromDb, redirectFromDb } from './db';

/**
 * Edição atual do feed. Com Supabase: lê do banco (em cache, invalidado pelas tags
 * "feed"/"settings" quando o Studio publica). Sem Supabase: dados de exemplo.
 */
export const getFeedData = unstable_cache(
  async (): Promise<FeedData> => {
    if (publicFromDb()) return loadFeedFromDb();
    const contents = SEED_ITEMS.filter((i) => i.format !== 'ad') as ContentCard[];
    return {
      ...SEED_FEED,
      items: assembleFeed(contents, { colorMode: SEED_FEED.settings.colorMode, adEvery: 6, feedAds: [SEED_FEED_AD], adStartAfter: 4 }),
    };
  },
  ['feed-v2'], // troque ao mudar o formato ou a fonte dos dados (o cache do R2 sobrevive ao deploy)
  { tags: ['feed', 'settings'], revalidate: 3600 },
);

/**
 * Um conteúdo publicado pelo slug, quando ele não está na edição atual (oculto da home
 * ou mais antigo que os 40 da edição). Mesmo cache e mesmas tags do feed.
 */
export const getContentBySlug = (slug: string) =>
  unstable_cache(
    async (): Promise<ContentCard | null> => {
      if (!publicFromDb() || !/^[a-z0-9-]{1,90}$/.test(slug)) return null;
      const d = await loadFeedFromDb({ slug });
      return (d.items.find((i) => i.format !== 'ad') as ContentCard | undefined) || null;
    },
    ['content-v1', slug],
    { tags: ['feed', 'settings'], revalidate: 3600 },
  )();

/** Endereço novo de um post que trocou de slug depois de publicado (null se não houver). */
export const getRedirectSlug = (slug: string) =>
  unstable_cache(
    async (): Promise<string | null> => (publicFromDb() && /^[a-z0-9-]{1,90}$/.test(slug) ? redirectFromDb(slug) : null),
    ['redirect-v1', slug],
    { tags: ['feed'], revalidate: 3600 },
  )();

/** Endereços de todos os conteúdos publicados (sitemap). */
/** Publicados para os índices (sitemap, RSS, llms.txt), mais novos primeiro. */
export const getIndexItems = unstable_cache(
  async (): Promise<IndexItem[]> => {
    if (publicFromDb()) return listPublishedFromDb();
    return SEED_ITEMS.filter((i) => i.format !== 'ad').map((i) => {
      const c = i as ContentCard;
      return { slug: c.slug, format: c.format, title: c.title, kicker: c.kicker, description: describe(c), publishedAt: c.publishedAt, image: coverOf(c) };
    });
  },
  ['index-v1'],
  { tags: ['feed'], revalidate: 3600 },
);

/**
 * Build sem acesso ao banco (o do GitHub Actions) com o site lendo do banco: em vez de
 * pré-renderizar a home e o sitemap com dados de exemplo, eles passam a ser gerados por
 * pedido (os dados continuam no cache, invalidado pela tag "feed"). Com SUPABASE_URL e
 * SUPABASE_SECRET_KEY no ambiente do build, voltam a ser estáticos (ISR).
 */
export async function liveDataOnly() {
  if (!publicFromDb() && (process.env.CONTENT_SOURCE || 'db') !== 'seed') await connection();
}
