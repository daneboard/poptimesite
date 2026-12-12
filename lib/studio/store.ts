import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PRESETS, isHex, isToneValue, nearestPreset, type ToneKey } from '@/lib/color';
import type { Category, Format } from '@/lib/content/types';
import { FORMAT, derive, firstPick, isFormat, newDraft, readMinutes, slugify, type AuthorOpt, type Draft, type Status } from './formats';
import { isPick, type MediaPick } from './media-types';
import { isAdminKey } from '@/lib/painel/key';
import { cleanRich, richToText } from '@/lib/rich';
import { editoriasOf } from '@/lib/painel/admin-shared';

/** Endereços que já são páginas/rotas do site: um post com esse slug ficaria inacessível. */
const RESERVED_SLUGS = new Set(['privacidade', 'api', 'm', 'sitemap', 'robots', 'manifest', 'icon', 'favicon']);
const slugTaken = (s: string) => RESERVED_SLUGS.has(s) || isAdminKey(s);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);

export interface MediaRow {
  id: string; kind: MediaPick['kind']; variants: Record<string, string>; width: number | null; height: number | null;
  dominant_color: string | null; thumb: string | null; alt: string; credit: string | null;
}
export const MEDIA_COLS = 'id,kind,variants,width,height,dominant_color,thumb,alt,credit';
export const toPick = (r: MediaRow): MediaPick => ({
  $media: r.id, kind: r.kind, src: r.variants.src, webp: r.variants.webp, video: r.variants.video, poster: r.variants.poster, audio: r.variants.audio, youtube: r.variants.youtube, orig: r.variants.orig, rect: r.variants.rect,
  w: r.width || undefined, h: r.height || undefined,
  color: r.dominant_color || undefined, thumb: r.thumb || undefined, alt: r.alt, credit: r.credit || undefined,
});

function mediaIds(v: unknown, out: Set<string>) {
  if (Array.isArray(v)) v.forEach((x) => mediaIds(x, out));
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (isUuid(o.$media)) out.add(o.$media);
    Object.values(o).forEach((x) => mediaIds(x, out));
  }
}
function hydrate(v: unknown, m: Map<string, MediaPick>): unknown {
  if (Array.isArray(v)) return v.map((x) => hydrate(x, m));
  if (!v || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  if (typeof o.$media === 'string') return m.get(o.$media) || { kind: 'photo', label: 'Imagem removida' };
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, hydrate(x, m)]));
}

export async function listAuthors(sb: SupabaseClient): Promise<AuthorOpt[]> {
  const { data } = await sb.from('authors').select('id,slug,name,avatar_id').order('name');
  const rows = (data || []) as { id: string; slug: string; name: string; avatar_id: string | null }[];
  const ids = rows.map((r) => r.avatar_id).filter(isUuid);
  const media = ids.length ? (((await sb.from('media').select(MEDIA_COLS).in('id', ids)).data || []) as MediaRow[]) : [];
  const m = new Map(media.map((r) => [r.id, toPick(r)]));
  return rows.map((r) => ({ id: r.id, slug: r.slug, name: r.name, avatar: r.avatar_id ? m.get(r.avatar_id) : undefined }));
}

/** Conteúdo do banco → rascunho do Studio (com as mídias completas para a prévia). */
export async function loadDraft(sb: SupabaseClient, id: string): Promise<Draft | null> {
  const { data: r } = await sb.from('contents')
    .select('id,format,status,slug,title,kicker,dek,seo_title,seo_description,cover_id,color_mode,tone,categories,keywords,publish_at,published_at,data,content_authors(author_id,position)')
    .eq('id', id).maybeSingle();
  if (!r) return null;
  const ids = new Set<string>();
  if (isUuid(r.cover_id)) ids.add(r.cover_id);
  mediaIds(r.data, ids);
  const rows = ids.size ? (((await sb.from('media').select(MEDIA_COLS).in('id', [...ids])).data || []) as MediaRow[]) : [];
  const m = new Map(rows.map((x) => [x.id, toPick(x)]));
  const base = newDraft(r.id, r.format as Format);
  const data = hydrate(r.data, m) as Record<string, unknown>;
  const hex = isHex(data.toneHex) ? data.toneHex : null;
  delete data.toneHex;
  return {
    ...base,
    status: r.status as Status, slug: r.slug, title: r.title, kicker: r.kicker || '', dek: r.dek || '',
    seoTitle: r.seo_title || '', seoDescription: r.seo_description || '',
    cover: FORMAT[base.format].cover && r.cover_id ? m.get(r.cover_id) : undefined,
    colorMode: r.color_mode as Draft['colorMode'], tone: hex || (r.tone as ToneKey) || base.tone,
    cats: r.categories as Category[], keywords: (r.keywords as string[]).join(', '),
    authors: ((r.content_authors || []) as { author_id: string; position: number }[]).sort((a, b) => a.position - b.position).map((a) => a.author_id),
    publishAt: r.publish_at, publishedAt: r.published_at,
    data: { ...base.data, ...data },
  };
}

// ---------------------------------------------------------------- gravação

/** Limpa o JSON do formato: mídia vira {"$media": id}, textos e listas com limite, chaves de votação deste conteúdo. */
function clean(v: unknown, id: string, depth = 0): unknown {
  if (depth > 8) return null;
  if (typeof v === 'string') return v.slice(0, 4000); // o texto puro de um bloco rico vem de richToText (até 30 mil)
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean' || v === null) return v;
  if (Array.isArray(v)) return v.slice(0, 40).map((x) => clean(x, id, depth + 1));
  if (typeof v !== 'object') return null;
  if (isPick(v)) return isUuid(v.$media) ? { $media: v.$media } : null;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (!/^[a-zA-Z]{1,24}$/.test(k)) continue;
    if (k === 'tone') { out.tone = isToneValue(x) ? x : 'graphite'; continue; }
    if (k === 'key') { out.key = typeof x === 'string' && x.startsWith(id + ':') && /^[\w.:-]{1,120}$/.test(x) ? x : null; continue; }
    if (k === 'counts') continue;
    if (k === 'rich') continue; // tratado abaixo
    out[k] = clean(x, id, depth + 1);
  }
  // texto rico do editor: só o subconjunto aceito; o texto puro ao lado sai dele (busca, SEO)
  if ('rich' in (v as Record<string, unknown>)) {
    const rich = cleanRich((v as Record<string, unknown>).rich);
    if (rich) { out.rich = rich; out.text = richToText(rich); }
  }
  return out;
}

interface PollRow { key: string; content_id: string; kind: 'poll' | 'reaction' | 'rating'; labels: string[] }
function polls(v: unknown, id: string, out: PollRow[], parent = '') {
  if (Array.isArray(v)) { v.forEach((x) => polls(x, id, out, parent)); return; }
  if (!v || typeof v !== 'object') return;
  const o = v as Record<string, unknown>;
  if (typeof o.key === 'string' && o.key) {
    if (o.rating === true) out.push({ key: o.key, content_id: id, kind: 'rating', labels: ['1', '2', '3', '4', '5'] });
    else if (Array.isArray(o.labels)) {
      const labels = (o.labels as unknown[]).map((l, i) => (typeof l === 'string' && l.trim() ? l.trim().slice(0, 80) : `Opção ${i + 1}`)).slice(0, 12);
      if (labels.length) out.push({ key: o.key, content_id: id, kind: parent === 'reactions' ? 'reaction' : 'poll', labels });
    }
  }
  for (const [k, x] of Object.entries(o)) polls(x, id, out, k);
}

export type SaveMode = 'draft' | 'publish' | 'schedule';
export interface SaveResult { ok?: boolean; error?: string; status?: Status; slug?: string; publishAt?: string | null; savedAt?: string }

const trim = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function saveDraft(sb: SupabaseClient, userId: string, role: string, d: Draft, mode: SaveMode, when?: string | null): Promise<SaveResult> {
  if (!isUuid(d.id) || !isFormat(d.format)) return { error: 'Conteúdo inválido.' };
  const title = trim(d.title, 120);
  if (!title) return { error: 'Dê um título antes de salvar.' };
  if (mode !== 'draft' && role === 'colunista') return { error: 'Só editores publicam ou agendam. Salve o rascunho e avise a edição.' };

  // editorias válidas = as pílulas cadastradas agora (removidas saem do conteúdo ao salvar)
  const { data: st } = await sb.from('settings').select('data').eq('id', 1).maybeSingle();
  const keys = new Set(editoriasOf((st?.data || {}) as Record<string, unknown>).map((p) => p.key));
  const { data: prev } = await sb.from('contents').select('id,status,slug,published_at').eq('id', d.id).maybeSingle();

  // endereço: o pedido, ou do título; único no site
  let slug = slugify(d.slug || title) || 'conteudo';
  for (let n = 2; n < 50; n++) {
    const { data: other } = await sb.from('contents').select('id').eq('slug', slug).neq('id', d.id).maybeSingle();
    if (!other && !slugTaken(slug)) break;
    slug = `${slugify(d.slug || title).slice(0, 76)}-${n}`;
  }

  let status: Status = prev?.status === 'published' && mode === 'draft' ? 'published' : 'draft';
  let publishAt: string | null = null;
  if (mode === 'publish') status = 'published';
  if (mode === 'schedule') {
    const t = when ? new Date(when) : null;
    if (!t || Number.isNaN(t.getTime()) || t.getTime() < Date.now() + 30_000) return { error: 'Escolha um horário no futuro.' };
    status = 'scheduled';
    publishAt = t.toISOString();
  }

  const data = clean(derive(d.format, d.data), d.id) as Record<string, unknown>;
  // cor livre do card fica no JSON (a coluna `tone` só aceita presets: guarda o mais próximo)
  delete data.toneHex;
  if (isHex(d.tone)) data.toneHex = d.tone.toUpperCase();
  // formatos com foto principal: a capa é a escolhida; nos outros, a primeira imagem do formato
  const cover = FORMAT[d.format].cover ? d.cover : firstPick(d.data);
  const keywords = [...new Set(d.keywords.split(/[,;\n]+/).map((k) => k.trim().toLowerCase()).filter(Boolean))].slice(0, 30).map((k) => k.slice(0, 40));
  const row = {
    format: d.format, slug, title, kicker: trim(d.kicker, 80), dek: trim(d.dek, 400) || null,
    seo_title: trim(d.seoTitle, 70) || null, seo_description: trim(d.seoDescription, 170) || null,
    cover_id: cover && isUuid(cover.$media) ? cover.$media : null,
    color_mode: d.colorMode === 'auto' ? 'auto' : 'preset', tone: d.tone in PRESETS ? d.tone : isHex(d.tone) ? nearestPreset(d.tone) : 'graphite',
    categories: [...new Set(d.cats)].filter((c) => keys.has(c)).slice(0, 12),
    keywords, status, publish_at: publishAt,
    published_at: status === 'published' ? prev?.published_at || new Date().toISOString() : prev?.published_at || null,
    read_minutes: d.format === 'materia' ? readMinutes(d) : null,
    data,
  };

  const q = prev
    ? await sb.from('contents').update(row).eq('id', d.id).select('id').maybeSingle()
    : await sb.from('contents').insert({ id: d.id, ...row, created_by: userId }).select('id').maybeSingle();
  if (q.error || !q.data) {
    console.error('studio save', q.error?.message);
    return { error: q.error?.code === '42501' || !q.data ? 'Sem permissão para salvar este conteúdo.' : 'Não foi possível salvar.' };
  }

  // autoria, votações e vínculo com as mídias (galeria)
  const authors = d.authors.filter(isUuid).slice(0, 6);
  await sb.from('content_authors').delete().eq('content_id', d.id);
  if (authors.length) await sb.from('content_authors').insert(authors.map((author_id, position) => ({ content_id: d.id, author_id, position })));

  const pollRows: PollRow[] = [];
  polls(data, d.id, pollRows);
  if (pollRows.length) {
    const { error } = await sb.from('polls').upsert(pollRows, { onConflict: 'key' });
    if (error) console.error('studio polls', error.message);
  }

  const used = new Set<string>();
  mediaIds(data, used);
  if (row.cover_id) used.add(row.cover_id);
  await sb.from('content_media').delete().eq('content_id', d.id);
  if (used.size) await sb.from('content_media').insert([...used].map((media_id) => ({ content_id: d.id, media_id })));

  return { ok: true, status, slug, publishAt, savedAt: new Date().toISOString() };
}

/** Mídias por id já no formato do campo de mídia do painel. */
export async function picksById(sb: SupabaseClient, ids: (string | null | undefined)[]): Promise<Map<string, MediaPick>> {
  const list = [...new Set(ids.filter(isUuid))];
  if (!list.length) return new Map();
  const { data } = await sb.from('media').select(MEDIA_COLS).in('id', list);
  return new Map(((data || []) as MediaRow[]).map((r) => [r.id, toPick(r)]));
}
