import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import r2IncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache';
import { withRegionalCache } from '@opennextjs/cloudflare/overrides/incremental-cache/regional-cache';
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache';
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue';
import { purgeCache } from '@opennextjs/cloudflare/overrides/cache-purge/index';

/**
 * Cache do POPTime (ver PLANO-IMPLEMENTACAO.md §6):
 * - páginas ISR guardadas no R2, com cache regional (Cache API) na frente;
 * - tags (feed, content:<id>, settings…) no D1, invalidadas pelo Studio/Admin;
 * - revalidações em segundo plano numa fila Durable Object;
 * - purga do CDN por tag quando houver domínio próprio (no workers.dev é no-op).
 */
export default defineCloudflareConfig({
  incrementalCache: withRegionalCache(r2IncrementalCache, { mode: 'long-lived' }),
  tagCache: d1NextTagCache,
  queue: doQueue,
  cachePurge: purgeCache({ type: 'direct' }),
  enableCacheInterception: true,
});
