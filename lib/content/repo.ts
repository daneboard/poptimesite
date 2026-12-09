import 'server-only';
import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';
import { publicFromDb } from '@/lib/env';
import { assembleFeed } from './feed';
import { SEED_FEED, SEED_FEED_AD, SEED_ITEMS } from './seed';
import type { ContentCard, FeedData } from './types';
import { loadFeedFromDb } from './db';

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
 * Build sem acesso ao banco (o do GitHub Actions) com o site lendo do banco: em vez de
 * pré-renderizar a home e o sitemap com dados de exemplo, eles passam a ser gerados por
 * pedido (os dados continuam no cache, invalidado pela tag "feed"). Com SUPABASE_URL e
 * SUPABASE_SECRET_KEY no ambiente do build, voltam a ser estáticos (ISR).
 */
export async function liveDataOnly() {
  if (!publicFromDb() && (process.env.CONTENT_SOURCE || 'db') !== 'seed') await connection();
}
