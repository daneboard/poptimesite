import 'server-only';
import { db } from '@/lib/supabase/server';
import { PRESETS, autoPageTones, isHex, isToneValue, toneFromColor, toneOf, type Tone, type ToneKey } from '@/lib/color';
import { assembleFeed, orderFeed } from './feed';
import { SEED_FEED } from './seed';
import {
  FORMAT_LABEL, type AdCreative, type AppSettings, type Author, type ContentCard, type FeedData,
  type Format, type IndexItem, type Media, type PopularItem,
} from './types';

interface MediaRow {
  id: string; kind: Media['kind']; variants: Record<string, string>; width: number | null; height: number | null;
  dominant_color: string | null; thumb: string | null; alt: string; credit: string | null;
}
interface ContentRow {
  id: string; format: Format; slug: string; title: string; kicker: string; dek: string | null;
  seo_title: string | null; seo_description: string | null; cover_id: string | null;
  color_mode: 'auto' | 'preset'; tone: ToneKey | null; categories: string[]; keywords: string[];
  published_at: string; updated_at?: string; read_minutes: number | null; data: Record<string, unknown>;
  content_authors: { position: number; authors: { id: string; slug: string; name: string; avatar_id: string | null } }[];
}
interface CampaignRow {
  id: string; name: string; advertiser: string | null; kind: AdCreative['kind']; media_id: string | null;
  html: string | null; href: string | null; placements: string[]; categories: string[]; weight: number;
}

const toMedia = (r: MediaRow | undefined, fallback?: Partial<Media>): Media =>
  r
    ? {
        kind: r.kind, alt: r.alt, credit: r.credit || undefined, w: r.width || undefined, h: r.height || undefined,
        avif: r.variants.avif, webp: r.variants.webp, src: r.variants.src, video: r.variants.video,
        poster: r.variants.poster, audio: r.variants.audio, youtube: r.variants.youtube, color: r.dominant_color || undefined, thumb: r.thumb || undefined,
      }
    : { kind: 'photo', label: '', ...fallback };

/** Coleta ids {"$media": id} e chaves de votação dentro do JSON do formato. */
function scan(v: unknown, mediaIds: Set<string>, pollKeys: Set<string>) {
  if (Array.isArray(v)) { v.forEach((x) => scan(x, mediaIds, pollKeys)); return; }
  if (!v || typeof v !== 'object') return;
  const o = v as Record<string, unknown>;
  if (typeof o.$media === 'string') mediaIds.add(o.$media);
  if (typeof o.key === 'string' && (Array.isArray(o.labels) || o.rating === true)) pollKeys.add(o.key);
  Object.values(o).forEach((x) => scan(x, mediaIds, pollKeys));
}

function resolve(v: unknown, media: Map<string, MediaRow>, counts: Map<string, number[]>): unknown {
  if (Array.isArray(v)) return v.map((x) => resolve(x, media, counts));
  if (!v || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  if (typeof o.$media === 'string') return toMedia(media.get(o.$media), { label: (o.label as string) || '' });
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(o)) {
    if (k === 'tone' && isToneValue(x)) out[k] = toneOf(x);
    else out[k] = resolve(x, media, counts);
  }
  if (typeof o.key === 'string' && counts.has(o.key)) out.counts = counts.get(o.key);
  return out;
}

function pickWeighted<T extends { weight: number }>(list: T[], seed: number): T | undefined {
  const total = list.reduce((a, b) => a + b.weight, 0);
  if (!total) return undefined;
  let r = seed % total;
  for (const x of list) { if (r < x.weight) return x; r -= x.weight; }
  return list[0];
}

/**
 * Edição do feed (40 mais recentes publicados). Com `slug`, monta só aquele conteúdo
 * publicado, mesmo oculto da home ou fora dos 40 (link direto e busca do Google).
 */
export async function loadFeedFromDb(opts: { slug?: string } = {}): Promise<FeedData> {
  const s = db();
  const nowIso = new Date().toISOString();
  const [settingsQ, synQ, placementsQ, campaignsQ, slotsQ, contentsQ, popularQ] = await Promise.all([
    s.from('settings').select('data').eq('id', 1).single(),
    s.from('synonyms').select('from_term,to_term'),
    s.from('ad_placements').select('*'),
    s.from('ad_campaigns').select('id,name,advertiser,kind,media_id,html,href,placements,categories,weight')
      .eq('active', true).or(`starts_at.is.null,starts_at.lte.${nowIso}`).or(`ends_at.is.null,ends_at.gt.${nowIso}`),
    s.from('feed_slots').select('content_id,position,hidden,tone_override'),
    (() => {
      const q = s.from('contents')
        .select('id,format,slug,title,kicker,dek,seo_title,seo_description,cover_id,color_mode,tone,categories,keywords,published_at,updated_at,read_minutes,data,content_authors(position,authors(id,slug,name,avatar_id))')
        .eq('status', 'published').lte('published_at', nowIso);
      return opts.slug ? q.eq('slug', opts.slug).limit(1) : q.order('published_at', { ascending: false }).limit(40);
    })(),
    s.from('popular').select('rank,content_id').order('rank'),
  ]);
  for (const q of [settingsQ, contentsQ]) if (q.error) throw new Error('Supabase: ' + q.error.message);

  const sd = (settingsQ.data?.data || {}) as Record<string, unknown> & Partial<AppSettings>;
  const settings: AppSettings = {
    ...SEED_FEED.settings,
    ...sd,
    synonyms: (synQ.data || []).map((r) => ({ from: r.from_term as string, to: r.to_term as string })),
  } as AppSettings;

  const rows = (contentsQ.data || []) as unknown as ContentRow[];
  const slots = new Map((slotsQ.data || []).map((r) => [r.content_id as string, r]));
  const campaigns = (campaignsQ.data || []) as CampaignRow[];

  // mídia e votações referenciadas
  const mediaIds = new Set<string>();
  const pollKeys = new Set<string>();
  for (const r of rows) {
    if (r.cover_id) mediaIds.add(r.cover_id);
    r.content_authors.forEach((ca) => ca.authors.avatar_id && mediaIds.add(ca.authors.avatar_id));
    scan(r.data, mediaIds, pollKeys);
  }
  campaigns.forEach((c) => c.media_id && mediaIds.add(c.media_id));
  const pinnedCfg = sd.pinnedPoll as { key: string; title: string } | null | undefined;
  if (pinnedCfg?.key) pollKeys.add(pinnedCfg.key);

  const [mediaQ, resultsQ, pinnedQ] = await Promise.all([
    mediaIds.size ? s.from('media').select('id,kind,variants,width,height,dominant_color,thumb,alt,credit').in('id', [...mediaIds]) : Promise.resolve({ data: [] }),
    pollKeys.size ? s.rpc('poll_results', { p_keys: [...pollKeys] }) : Promise.resolve({ data: [] }),
    pinnedCfg?.key ? s.from('polls').select('key,labels,closed,closes_at').eq('key', pinnedCfg.key).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const media = new Map(((mediaQ.data || []) as MediaRow[]).map((m) => [m.id, m]));
  const counts = new Map(((resultsQ.data || []) as { key: string; counts: number[] }[]).map((r) => [r.key, r.counts.map(Number)]));

  const cardTone = (r: ContentRow): Tone => {
    const override = slots.get(r.id)?.tone_override as ToneKey | undefined;
    if (override) return PRESETS[override];
    // cor escolhida no Studio: preset ou cor livre (guardada no JSON)
    const hex = (r.data as { toneHex?: unknown } | null)?.toneHex;
    const own = isHex(hex) ? toneOf(hex) : PRESETS[r.tone || 'graphite'];
    if (settings.colorMode === 'preset' || r.color_mode === 'preset') return own;
    const c = r.cover_id ? media.get(r.cover_id)?.dominant_color : null;
    return c ? toneFromColor(c) : own;
  };

  let cards: ContentCard[] = rows
    .filter((r) => !!opts.slug || !slots.get(r.id)?.hidden)
    .map((r) => {
      const authors: Author[] = r.content_authors
        .sort((a, b) => a.position - b.position)
        .map((ca) => ({ id: ca.authors.id, slug: ca.authors.slug, name: ca.authors.name, avatar: ca.authors.avatar_id ? toMedia(media.get(ca.authors.avatar_id)) : undefined }));
      const cover = r.cover_id ? toMedia(media.get(r.cover_id)) : undefined;
      const data = resolve(r.data, media, counts) as Record<string, unknown>;
      delete data.toneHex;
      const tone = cardTone(r);
      // páginas do guide: cada uma com foto pega a cor da foto (a não ser que tenha cor fixa);
      // cor trocada na Home e feed ou modo "Presets" global: a foto não manda
      const photos = !slots.get(r.id)?.tone_override && settings.colorMode !== 'preset';
      if (r.format === 'guide' && Array.isArray(data.pages)) {
        data.pages = photos
          ? autoPageTones(data.pages as { type: string }[], tone, r.color_mode !== 'preset')
          : (data.pages as { type: string; tone?: unknown }[]).map((p) => (p.type === 'cover' ? { ...p, tone } : p));
      }
      return {
        id: r.id, slug: r.slug, format: r.format, title: r.title, kicker: r.kicker, tone, toneKey: r.tone || undefined,
        cats: r.categories, keywords: r.keywords, authors, publishedAt: r.published_at, updatedAt: r.updated_at,
        seoTitle: r.seo_title || undefined, seoDescription: r.seo_description || r.dek || undefined,
        dek: r.dek || '', readMin: r.read_minutes || 3,
        media: cover, hero: cover,
        ...data,
      } as unknown as ContentCard;
    });

  // ordem: posições fixadas no admin + regras do feed (guide do dia no topo, alternar formatos)
  const fixed = new Map<string, number>();
  for (const [id, sl] of slots) if (typeof sl.position === 'number') fixed.set(id, sl.position as number);
  cards = orderFeed(cards, fixed, { pinGuide: sd.pinGuide !== false, mixFormats: sd.mixFormats !== false });

  // publicidade
  const placement = new Map((placementsQ.data || []).map((p) => [p.key as string, p]));
  const seed = Math.floor(Date.now() / 600_000); // gira a cada 10 min (cache)
  const creativeOf = (c: CampaignRow): AdCreative => ({
    id: c.id, kind: c.kind, label: c.name, advertiser: c.advertiser || undefined, href: c.href || undefined,
    html: c.html || undefined, media: c.media_id ? toMedia(media.get(c.media_id)) : undefined,
  });
  const forPlacement = (key: string) =>
    placement.get(key)?.enabled === false ? [] : campaigns.filter((c) => c.placements.includes(key));
  const one = (key: string) => { const c = pickWeighted(forPlacement(key), seed); return c ? creativeOf(c) : undefined; };
  const feedCfg = placement.get('feed');
  const feedAds = forPlacement('feed').flatMap((c) => new Array(c.weight).fill(c)).map(creativeOf);

  const guideAd = one('guide_chapter');
  cards = cards.map((c) => (c.format === 'guide' ? { ...c, pages: c.pages.map((p) => (p.type === 'ad' ? { ...p, creative: guideAd } : p)).filter((p) => p.type !== 'ad' || guideAd) } : c));

  const byId = new Map(cards.map((c) => [c.id, c]));
  const popular: PopularItem[] = (settings as unknown as { popularMode?: string }).popularMode === 'manual'
    ? ((sd.popularManual as string[]) || []).map((id) => byId.get(id)).filter(Boolean).slice(0, 5).map((c) => pop(c!))
    : (popularQ.data || []).map((p) => byId.get(p.content_id as string)).filter(Boolean).slice(0, 5).map((c) => pop(c!));

  const pinned = pinnedCfg?.key && pinnedQ.data
    ? { title: pinnedCfg.title, poll: { key: pinnedCfg.key, labels: pinnedQ.data.labels as string[], counts: counts.get(pinnedCfg.key), closed: !!pinnedQ.data.closed } }
    : undefined;

  return {
    items: assembleFeed(cards, { colorMode: settings.colorMode, adEvery: feedCfg?.every_n || 4, adStartAfter: feedCfg?.start_after || undefined, feedAds: feedCfg?.enabled === false ? [] : feedAds }),
    settings,
    popular,
    pinned,
    ads: { guideChapter: guideAd, articleMid: one('article_mid'), articleEnd: one('article_end'), desktopSide: one('desktop_side') },
  };
}

function pop(c: ContentCard): PopularItem {
  const m = (c as { media?: Media }).media || { kind: 'photo' as const, label: '' };
  // miniatura: só a imagem (sem player de áudio/vídeo dentro do botão da lista)
  return { id: c.id, formatLabel: FORMAT_LABEL[c.format], title: c.title, media: { ...m, label: '', audio: undefined, video: undefined, src: m.video ? m.poster || m.src : m.src } };
}

/** Todos os publicados (sitemap, RSS, llms.txt): mais novos primeiro, com resumo e capa. */
export async function listPublishedFromDb(): Promise<IndexItem[]> {
  const { data, error } = await db().from('contents')
    .select('slug,format,title,kicker,dek,seo_description,published_at,updated_at,media:cover_id(kind,variants)')
    .eq('status', 'published').lte('published_at', new Date().toISOString()).order('published_at', { ascending: false }).limit(5000);
  if (error) throw new Error('Supabase: ' + error.message);
  type Row = { slug: string; format: Format; title: string; kicker: string; dek: string | null; seo_description: string | null; published_at: string; updated_at: string; media: { kind: string; variants: Record<string, string> } | null };
  return ((data || []) as unknown as Row[]).map((r) => {
    const v = r.media?.variants;
    // GIF/vídeo: a imagem parada (pôster) serve de capa nos buscadores
    const image = v ? (r.media!.kind === 'gif' || v.video || v.youtube ? v.poster || v.src : v.src) : undefined;
    return {
      slug: r.slug, format: r.format, title: r.title, kicker: r.kicker,
      description: (r.seo_description || r.dek || '').trim() || undefined,
      publishedAt: r.published_at, updatedAt: r.updated_at, image,
    };
  });
}

/** Endereço atual de um conteúdo publicado que já teve `slug` como endereço (301). */
export async function redirectFromDb(slug: string): Promise<string | null> {
  const { data, error } = await db().from('slug_redirects').select('contents(slug,status)').eq('old_slug', slug).maybeSingle();
  if (error) { console.error('slug_redirects', error.message); return null; }
  const c = (data as { contents: { slug: string; status: string } | null } | null)?.contents;
  return c && c.status === 'published' && c.slug !== slug ? c.slug : null;
}
