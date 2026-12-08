import { PRESETS } from '@/lib/color';
import type { AdCreative, ContentCard, FeedData, FeedItem } from './types';

/**
 * Monta a edição: aplica o modo de cor global e intercala os anúncios do feed
 * com a cadência definida no admin (1 anúncio a cada N cards de conteúdo,
 * nunca como último card).
 */
export function assembleFeed(
  contents: ContentCard[],
  opts: { colorMode: FeedData['settings']['colorMode']; adEvery: number; feedAds: AdCreative[]; adStartAfter?: number },
): FeedItem[] {
  const neutral = opts.colorMode === 'neutro';
  const items = contents.map((c) => (neutral ? neutralize(c) : c));
  const out: FeedItem[] = [];
  const every = Math.max(2, opts.adEvery || 0);
  const start = opts.adStartAfter ?? every;
  let n = 0, a = 0;
  items.forEach((c, i) => {
    out.push(c);
    n++;
    const isLast = i === items.length - 1;
    if (!isLast && opts.feedAds.length && n >= start && (n - start) % every === 0) {
      const creative = opts.feedAds[a++ % opts.feedAds.length];
      out.push({ format: 'ad', id: 'ad-' + a, creative });
    }
  });
  return out;
}

function neutralize(c: ContentCard): ContentCard {
  const g = PRESETS.graphite;
  if (c.format === 'guide') return { ...c, tone: g, pages: c.pages.map((p) => ({ ...p, tone: g })) };
  return { ...c, tone: g };
}

/** Chaves de votação de um card (para atualizar as contagens de quem já votou). */
export function pollKeysOf(it: FeedItem): string[] {
  switch (it.format) {
    case 'guide':
      return it.pages.flatMap((p) => ('poll' in p && p.poll ? [p.poll.key] : []).concat('reactions' in p && p.reactions ? [p.reactions.key] : []));
    case 'materia': return it.body.flatMap((b) => (b.type === 'termometro' ? [b.poll.key] : []));
    case 'album': return [it.rating.key];
    case 'ad': case 'flash': case 'radar': case 'quiz': return [];
    default: return [it.poll.key];
  }
}

export function searchText(it: FeedItem): string {
  if (it.format === 'ad') return '';
  return [...it.keywords, it.title, it.kicker].join(' ');
}
