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

/**
 * Ordem da edição (a mesma no site e no painel "Home e feed").
 * `items` chega do mais novo para o mais antigo. Cards com posição fixa (`fixed`, índice
 * a partir de 0) ficam exatamente ali; o resto preenche os espaços livres por data,
 * com o guide do dia no topo e sem dois formatos iguais seguidos (se ligados).
 * Conteúdo novo entra sozinho nos espaços livres, sem precisar reordenar nada.
 */
export function orderFeed<T extends { id: string; format: string }>(
  items: T[],
  fixed: Map<string, number>,
  opts: { pinGuide: boolean; mixFormats: boolean },
): T[] {
  let auto = items.filter((c) => !fixed.has(c.id));
  const pins = items.filter((c) => fixed.has(c.id)).sort((a, b) => fixed.get(a.id)! - fixed.get(b.id)!);
  const taken = new Set(pins.map((c) => fixed.get(c.id)!));
  if (opts.pinGuide && !taken.has(0)) {
    const g = auto.findIndex((c) => c.format === 'guide');
    if (g > 0) auto = [auto[g], ...auto.slice(0, g), ...auto.slice(g + 1)];
  }
  if (opts.mixFormats) {
    auto = auto.slice();
    for (let i = 1; i < auto.length - 1; i++) {
      if (auto[i].format === auto[i - 1].format) {
        const j = auto.findIndex((c, k) => k > i && c.format !== auto[i - 1].format);
        if (j > 0) [auto[i], auto[j]] = [auto[j], auto[i]];
      }
    }
  }
  const out: T[] = [];
  let a = 0, p = 0;
  while (out.length < items.length) {
    if (p < pins.length && fixed.get(pins[p].id)! <= out.length) out.push(pins[p++]);
    else if (a < auto.length) out.push(auto[a++]);
    else out.push(pins[p++]);
  }
  return out;
}
