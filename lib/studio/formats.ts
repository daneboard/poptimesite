/**
 * Modelo do Studio (usado no navegador e no servidor): os 10 formatos, o rascunho em edição,
 * a prévia (rascunho → card do app) e a gravação (rascunho → linha do banco).
 * Mídia no rascunho = MediaPick (tem `$media`); no banco vira só {"$media": id}.
 * Cores (card e páginas do guide) ficam como preset ("lilac") ou cor livre ("#7B2CBF"); a prévia e o
 * feed trocam pela cor. Toda tela com foto pega a cor da foto, a não ser que tenha cor fixa.
 */
import { PRESETS, autoPageTones, isToneValue, nearestPreset, toneFromColor, toneOf, type Tone, type ToneKey } from '@/lib/color';
import type { Category, ContentCard, Format, Media } from '@/lib/content/types';
import { isPick, type MediaPick } from './media-types';
import type { SlotKey } from './slots';

export type Status = 'draft' | 'scheduled' | 'published' | 'archived';

export interface Draft {
  id: string;
  format: Format;
  status: Status;
  title: string;
  kicker: string;
  dek: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  cover?: MediaPick;
  /** auto = cor da foto (sem foto, vale `tone`); preset = `tone` fixo */
  colorMode: 'auto' | 'preset';
  /** preset ou cor livre (#RRGGBB) */
  tone: string;
  cats: Category[];
  keywords: string;
  authors: string[];
  publishAt: string | null;
  publishedAt: string | null;
  /** campos do formato (ver blank()) */
  data: Record<string, unknown>;
}

export interface FormatDef {
  label: string;
  tone: ToneKey;
  kicker: string;
  /** espaço da mídia de destaque (só nos formatos com foto principal) */
  cover?: SlotKey;
  /** o card mostra a pílula de autoria */
  showsAuthors: boolean;
}

/** Ordem e padrões do studio.dc.html. */
export const FORMATS: [Format, FormatDef][] = [
  ['materia', { label: 'Matéria', tone: 'wine', kicker: 'Opinião impopular', cover: 'cover', showsAuthors: true }],
  ['guide', { label: 'Guide', tone: 'lilac', kicker: 'Guide', showsAuthors: true }],
  ['flash', { label: 'Flash', tone: 'graphite', kicker: 'Flash', cover: 'cover', showsAuthors: true }],
  ['enquete', { label: 'Enquete', tone: 'sunset', kicker: 'Enquete · sem cadastro', cover: 'cover', showsAuthors: false }],
  ['versus', { label: 'Versus', tone: 'sky', kicker: 'Daniel vs. Luiz', showsAuthors: false }],
  ['quiz', { label: 'POP Quiz', tone: 'lemon', kicker: 'POP Quiz diário', showsAuthors: false }],
  ['ranking', { label: 'Ranking', tone: 'mint', kicker: 'Ranking da comunidade', showsAuthors: false }],
  ['album', { label: 'Álbum', tone: 'coral', kicker: 'Álbum da semana · crítica', cover: 'album', showsAuthors: true }],
  ['paredao', { label: 'Paredão', tone: 'ocean', kicker: 'POP Reality · paredão', showsAuthors: false }],
  ['radar', { label: 'Radar', tone: 'sand', kicker: 'Radar · indicações', showsAuthors: false }],
];
export const FORMAT: Record<Format, FormatDef> = Object.fromEntries(FORMATS) as Record<Format, FormatDef>;
export const isFormat = (f: unknown): f is Format => typeof f === 'string' && f in FORMAT;

export const CATS: [Category, string][] = [['alta', 'Em alta'], ['musica', 'Música'], ['realities', 'Realities'], ['cinema', 'Cinema'], ['internet', 'Internet']];
export const REACTION_LABELS = ['Real demais', 'Hmm', 'Discordo'];
/** Sugestões rápidas de reação (o editor pode escrever qualquer outra). */
export const RX_SUGGEST = ['Real demais', 'Hmm', 'Discordo', 'Concordo', 'Amei', 'Hino', 'Flop', 'Ranço', 'Chorei', 'Socorro', '🔥', '😭', '💀', '👏'];

/** Reações válidas (Configurações e Studio): de 2 a 4, sem repetir, até 24 caracteres. */
export function cleanReactions(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const out = [...new Set(v.map((x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, 24) : '')).filter(Boolean))];
  return out.length >= 2 && out.length <= 4 ? out : null;
}
export const TERMO_LABELS = ['Concordo', 'Em partes', 'Discordo'];
export const STAR_LABELS = ['1', '2', '3', '4', '5'];

/** Nome curto e aleatório para a chave de uma votação: "<id do conteúdo>:<nome>". Estável depois de criado. */
export const pollKey = (id: string) => `${id}:${Math.random().toString(36).slice(2, 8)}`;
export const ph = (kind: Media['kind'], label: string): Media => ({ kind, label });

export type GuidePageType = 'cover' | 'text' | 'data' | 'ad' | 'poll' | 'truefalse' | 'versus' | 'opinion' | 'embed' | 'community';
export const GUIDE_PAGES: [GuidePageType, string][] = [
  ['text', 'Capítulo de texto'], ['data', 'Capítulo de dados'], ['poll', 'Enquete'], ['truefalse', 'Verdadeiro ou falso'], ['versus', 'Versus'],
  ['opinion', 'Opinião'], ['embed', 'Post de rede social'], ['community', 'Comunidade'], ['ad', 'Publicidade'],
];
export const TF_LABELS = ['Verdadeiro', 'Falso'];
export const GUIDE_LABEL: Record<GuidePageType, string> = { cover: 'Capa', ...Object.fromEntries(GUIDE_PAGES) } as Record<GuidePageType, string>;

export function guidePage(id: string, type: GuidePageType, tone: ToneKey = 'graphite', rx: string[] = REACTION_LABELS): Record<string, unknown> {
  switch (type) {
    case 'cover': return { type, tone, media: ph('photo', 'Foto de capa'), chaptersLabel: '' };
    case 'text': return { type, tone, media: ph('photo', 'Foto do capítulo'), label: '', title: '', text: '', reactions: { key: pollKey(id), labels: [...rx] } };
    case 'data': return { type, tone, media: ph('photo', 'Imagem do gráfico'), label: '', title: '', bars: [{ h: 30, op: 0.25 }, { h: 48, op: 0.45 }, { h: 72, op: 0.7 }, { h: 96, op: 1 }], source: '' };
    case 'ad': return { type, tone: 'graphite' };
    case 'poll': return { type, tone, media: ph('photo', 'Foto da enquete'), label: '', title: '', poll: { key: pollKey(id), labels: ['', ''] } };
    case 'truefalse': return { type, tone, media: ph('photo', 'Foto da afirmação'), label: '', title: '', poll: { key: pollKey(id), labels: TF_LABELS }, answer: null, explain: '' };
    case 'embed': return { type, tone, label: '', title: '', embed: { url: '', caption: '' } };
    case 'versus': return { type, tone, label: '', title: '', a: { name: '', line: '', media: ph('photo', 'Foto A') }, b: { name: '', line: '', media: ph('photo', 'Foto B') }, poll: { key: pollKey(id), labels: ['', ''] } };
    case 'opinion': return { type, tone, media: ph('photo', 'Foto da opinião'), label: '', quote: '', reactions: { key: pollKey(id), labels: [...rx] } };
    case 'community': return { type, tone, label: '', title: '', poll: { key: pollKey(id), labels: TERMO_LABELS }, highlight: { handle: '', text: '' } };
  }
}

export type BlockType = 'p' | 'media' | 'gallery' | 'embed' | 'quote' | 'termometro' | 'ad';
export const MATERIA_BLOCKS: [BlockType, string][] = [['p', 'Texto'], ['media', 'Mídia'], ['gallery', 'Carrossel de fotos'], ['embed', 'Post de rede social'], ['quote', 'Citação'], ['termometro', 'Termômetro POP'], ['ad', 'Publicidade']];

export function materiaBlock(id: string, type: BlockType): Record<string, unknown> {
  switch (type) {
    case 'p': return { type, text: '' };
    case 'media': return { type, media: ph('photo', 'Mídia no meio do texto'), size: 'full' };
    case 'gallery': return { type, ratio: '4:5', size: 'full', items: [{ media: ph('photo', 'Foto 1'), caption: '' }, { media: ph('photo', 'Foto 2'), caption: '' }] };
    case 'embed': return { type, embed: { url: '', caption: '' } };
    case 'quote': return { type, text: '' };
    case 'termometro': return { type, poll: { key: pollKey(id), labels: TERMO_LABELS } };
    case 'ad': return { type, slot: 'article_mid' };
  }
}

/** Campos iniciais de cada formato. */
export function blank(id: string, format: Format, rx?: string[]): Record<string, unknown> {
  const poll = (labels: string[]) => ({ key: pollKey(id), labels });
  switch (format) {
    case 'enquete': return { poll: poll(['', '', '']) };
    case 'materia': return { body: [materiaBlock(id, 'p'), materiaBlock(id, 'media'), materiaBlock(id, 'p'), materiaBlock(id, 'ad'), materiaBlock(id, 'termometro')] };
    case 'flash': return { bullets: ['', '', ''] };
    case 'versus': return { a: { name: '', line: '', media: ph('photo', 'Foto A') }, b: { name: '', line: '', media: ph('photo', 'Foto B') }, poll: poll(['', '']) };
    case 'quiz': return {
      questions: [0, 1, 2].map(() => ({ q: '', o: ['', '', '', ''], c: 0, media: ph('photo', 'Imagem da pergunta') })),
      resultMedia: ph('photo', 'Imagem do resultado'),
      verdicts: ['Bora pro Radar!', 'Esquenta que melhora', 'Fã de carteirinha', 'Lenda do pop'],
    };
    case 'ranking': return { items: [1, 2, 3, 4, 5].map(() => ({ title: '', artist: '', media: ph('photo', '') })), poll: poll(['1', '2', '3', '4', '5']) };
    case 'album': return { scoreLabel: '', rating: { key: pollKey(id), rating: true } };
    case 'paredao': return { options: [0, 1, 2].map((i) => ({ name: '', media: ph('photo', 'Foto ' + 'ABC'[i]) })), poll: poll(['', '', '']), note: 'Toque na foto. Opinião de quem votou na POPTime, não o voto oficial.' };
    case 'radar': return { items: ['01 · Para ouvir', '02 · Para maratonar', '03 · A internet não esquece'].map((label) => ({ label, title: '', media: ph('photo', 'Capa') })) };
    case 'guide': return { pages: [guidePage(id, 'cover', 'lilac', rx), guidePage(id, 'text', 'lemon', rx), guidePage(id, 'poll', 'coral', rx), guidePage(id, 'ad'), guidePage(id, 'community', 'sand', rx)] };
  }
}

export function newDraft(id: string, format: Format, rx?: string[]): Draft {
  const f = FORMAT[format];
  return {
    id, format, status: 'draft', title: '', kicker: f.kicker, dek: '', slug: '', seoTitle: '', seoDescription: '',
    colorMode: 'auto', tone: f.tone, cats: [], keywords: '', authors: [], publishAt: null, publishedAt: null,
    data: blank(id, format, rx),
  };
}

export const slugify = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80).replace(/-$/, '');

/** Votações cujo texto vem de outro campo: lados do versus, itens do ranking, participantes do paredão. */
export function derivePolls(format: Format, data: Record<string, unknown>): Record<string, unknown> {
  const d = { ...data };
  const poll = d.poll as { key: string; labels: string[] } | undefined;
  if (!poll) return d;
  if (format === 'versus') d.poll = { ...poll, labels: [str((d.a as Rec)?.name) || 'Lado A', str((d.b as Rec)?.name) || 'Lado B'] };
  if (format === 'ranking') d.poll = { ...poll, labels: ((d.items as Rec[]) || []).map((x, i) => str(x.title) || String(i + 1)) };
  if (format === 'paredao') d.poll = { ...poll, labels: ((d.options as Rec[]) || []).map((x, i) => str(x.name) || 'Participante ' + 'ABCDEF'[i]) };
  return d;
}

/** Campos calculados: votações que vêm de nomes, contagem de capítulos do guide. */
export function derive(format: Format, data: Record<string, unknown>): Record<string, unknown> {
  const d = derivePolls(format, data);
  if (format === 'guide' && Array.isArray(d.pages)) {
    const pages = d.pages as Rec[];
    const chapters = pages.filter((p) => p.type !== 'cover' && p.type !== 'ad').length + 1;
    d.pages = pages.map((p) => {
      if (p.type === 'cover') return { ...p, chaptersLabel: `${chapters} capítulos` };
      if (p.type === 'truefalse' && p.poll) return { ...p, poll: { ...(p.poll as Rec), labels: TF_LABELS } };
      if (p.type === 'versus' && p.poll) return { ...p, poll: { ...(p.poll as Rec), labels: [str((p.a as Rec)?.name) || 'Lado A', str((p.b as Rec)?.name) || 'Lado B'] } };
      return p;
    });
  }
  return d;
}

type Rec = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Primeira mídia escolhida em qualquer lugar do formato (capa do card quando não há destaque). */
export function firstPick(v: unknown): MediaPick | undefined {
  if (isPick(v)) return v;
  if (Array.isArray(v)) { for (const x of v) { const p = firstPick(x); if (p) return p; } return undefined; }
  if (v && typeof v === 'object') for (const x of Object.values(v)) { const p = firstPick(x); if (p) return p; }
  return undefined;
}

export function allPicks(v: unknown, out = new Set<string>()): Set<string> {
  if (isPick(v)) out.add(v.$media);
  else if (Array.isArray(v)) v.forEach((x) => allPicks(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => allPicks(x, out));
  return out;
}

/** Tempo de leitura da matéria (200 palavras/min). */
export function readMinutes(d: Draft): number {
  const body = (d.data.body as Rec[] | undefined) || [];
  const words = [d.dek, ...body.map((b) => str(b.text))].join(' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function draftTone(d: Draft): Tone {
  const c = d.colorMode === 'auto' ? photoColor(d) : undefined;
  return c ? toneFromColor(c) : toneOf(d.tone);
}

/** Cor da foto principal do card (destaque ou a primeira imagem do formato), se houver. */
export function photoColor(d: Draft): string | undefined {
  return (d.cover || firstPick(d.data))?.color || undefined;
}

/** Para a prévia: troca nomes de preset por cores e põe contagens zeradas nas votações. */
function toPreview(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(toPreview);
  if (!v || typeof v !== 'object' || isPick(v)) return v;
  const o = v as Rec;
  const out: Rec = {};
  for (const [k, x] of Object.entries(o)) out[k] = k === 'tone' && isToneValue(x) ? toneOf(x) : toPreview(x);
  if (typeof o.key === 'string') {
    out.key = 'previa:' + o.key; // votos de teste na prévia não se misturam com os de verdade
    if (o.rating === true) out.counts = [0, 0, 0, 0, 0];
    else if (Array.isArray(o.labels)) out.counts = (o.labels as unknown[]).map(() => 0);
  }
  return out;
}

export interface AuthorOpt { id: string; slug: string; name: string; avatar?: MediaPick }

/** Rascunho → card do app (mesmos componentes do feed). */
export function draftToCard(d: Draft, authors: AuthorOpt[]): ContentCard {
  const fmt = FORMAT[d.format];
  const cover: Media = d.cover || ph('photo', fmt.cover === 'album' ? 'Capa do álbum' : 'Mídia de destaque');
  const data = toPreview(derive(d.format, d.data)) as Rec;
  if (d.format === 'guide') {
    // na prévia o espaço de anúncio aparece com o criativo da casa (no ar, sai da campanha ativa)
    data.pages = ((data.pages as Rec[]) || []).map((p) => (p.type === 'ad' ? { ...p, creative: { id: 'previa-ad', kind: 'house', label: 'Anúncio entre capítulos' } } : p));
    data.pages = autoPageTones(data.pages as Rec[], draftTone(d), d.colorMode === 'auto');
  }
  if (d.format === 'quiz') {
    const qs = (data.questions as Rec[]) || [];
    const v = ((data.verdicts as string[]) || []).filter(Boolean);
    data.verdicts = v.length ? v : ['…'];
    data.questions = qs.map((q) => ({ ...q, o: (q.o as string[]).map((o, i) => o || `Opção ${i + 1}`) }));
  }
  return {
    id: 'previa-' + d.id, slug: d.slug || slugify(d.title) || 'previa', format: d.format,
    title: d.title || 'Título do conteúdo', kicker: d.kicker, tone: draftTone(d), toneKey: d.tone in PRESETS ? d.tone : nearestPreset(d.tone), cats: d.cats,
    keywords: [], publishedAt: d.publishedAt || new Date().toISOString(),
    authors: d.authors.map((id) => authors.find((a) => a.id === id)).filter(Boolean).map((a) => ({ id: a!.id, slug: a!.slug, name: a!.name, avatar: a!.avatar })),
    dek: d.dek, readMin: readMinutes(d), media: cover, hero: cover,
    ...data,
  } as unknown as ContentCard;
}

export interface Check { label: string; ok: boolean }

/** Checklist da aba Publicação (studio.dc.html), ajustado ao formato. */
export function checklist(d: Draft): Check[] {
  const fmt = FORMAT[d.format];
  const media = d.cover || firstPick(d.data);
  const seo = d.seoTitle || d.title;
  const out: Check[] = [
    { label: 'Título com até 60 caracteres', ok: d.title.trim().length > 0 && d.title.length <= 60 },
    { label: fmt.cover ? 'Mídia de destaque escolhida' : 'Ao menos uma imagem enviada', ok: !!media },
    { label: 'Crédito da mídia preenchido', ok: !!media?.credit?.trim() },
  ];
  if (fmt.showsAuthors) out.push({ label: 'Ao menos um autor', ok: d.authors.length > 0 });
  out.push({ label: 'Ao menos uma editoria', ok: d.cats.length > 0 });
  out.push({ label: 'Título SEO com até 60 caracteres', ok: seo.length > 0 && seo.length <= 60 });
  return out;
}
