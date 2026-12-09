import 'server-only';
import { unstable_cache } from 'next/cache';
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
  ['feed-v1'],
  { tags: ['feed', 'settings'], revalidate: 3600 },
);
