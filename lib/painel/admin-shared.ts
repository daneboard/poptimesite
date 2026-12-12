/** Tipos e regras do painel usados no servidor e no navegador (sem segredos aqui). */
import { PRESETS, type ToneKey } from '@/lib/color';
import { FORMAT_LABEL, type Format } from '@/lib/content/types';

export type Result = { ok: true; note?: string } | { ok?: false; error: string };

export const TONE_KEYS = Object.keys(PRESETS) as ToneKey[];
export const isTone = (v: unknown): v is ToneKey => typeof v === 'string' && v in PRESETS;

export type ColorMode = 'auto' | 'preset' | 'neutro';
/**
 * Editorias = pílulas do feed, cadastradas em Home e feed. "all" (Para você) é fixa; as outras
 * a equipe cria e remove. A chave vai em contents.categories e não muda depois de criada.
 */
export interface PillCfg { key: string; label: string; visible: boolean }
export const PILLS_MAX = 16;
export const isPillKey = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,22}[a-z0-9])?$/.test(v);
export const DEFAULT_PILLS: PillCfg[] = [
  { key: 'all', label: 'Para você', visible: true },
  { key: 'alta', label: 'Em alta', visible: true },
  { key: 'musica', label: 'Música', visible: true },
  { key: 'realities', label: 'Realities', visible: true },
  { key: 'cinema', label: 'Cinema', visible: true },
  { key: 'internet', label: 'Internet', visible: true },
];
/** Pílulas gravadas nas configurações (ou as de fábrica). */
export function pillsOf(settings: Record<string, unknown>): PillCfg[] {
  const raw = Array.isArray(settings.pills) ? (settings.pills as PillCfg[]) : DEFAULT_PILLS;
  return raw.filter((p) => isPillKey(p?.key) && typeof p.label === 'string');
}
/** Editorias que um conteúdo pode ter: todas menos "Para você". */
export const editoriasOf = (settings: Record<string, unknown>) => pillsOf(settings).filter((p) => p.key !== 'all');
/** Chave nova a partir do nome: sem acento, minúscula, com hífen; única. */
export function newPillKey(label: string, taken: string[]): string | null {
  const base = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 20).replace(/-$/, '');
  if (!base) return null;
  let k = base, n = 2;
  while (taken.includes(k) || k === 'all') k = `${base}-${n++}`;
  return isPillKey(k) ? k : null;
}

/** O que a tela "Home e feed" grava de uma vez. */
export interface FeedSave {
  /** Todos os cards mostrados na tela (para limpar o que deixou de ser fixo/oculto). */
  ids: string[];
  fixed: Record<string, number>;
  hidden: string[];
  tones: Record<string, ToneKey | null>;
  adEvery: number;
  adStartAfter: number;
  feedAds: boolean;
  pinGuide: boolean;
  mixFormats: boolean;
  colorMode: ColorMode;
  tintPercent: number;
  hintSeconds: number;
  glass: boolean;
  photoBlend: boolean;
  toss: boolean;
  desktopKeys: boolean;
  pills: PillCfg[];
  popularMode: 'auto' | 'manual';
  popularManual: string[];
  pinnedPoll: { key: string; title: string } | null;
  noResultSuggestions: string[];
}

export const clamp = (n: unknown, lo: number, hi: number, dflt: number) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;
};

export const AD_PLACEMENTS = [
  { key: 'feed', name: 'Card do feed', size: '1080×1920 (9:16)', where: 'Entre os cards da home', slot: 'adFeed' },
  { key: 'guide_chapter', name: 'Entre capítulos', size: '1080×1920 (9:16)', where: 'Guide, na página de anúncio', slot: 'adFeed' },
  { key: 'article_mid', name: 'Meio da matéria', size: '720×270 (8:3)', where: 'Matéria completa', slot: 'adMid' },
  { key: 'article_end', name: 'Fim da matéria', size: '720×180 (4:1)', where: 'Matéria completa', slot: 'adEnd' },
  { key: 'desktop_side', name: 'Lateral desktop', size: '600×500 (6:5)', where: 'Coluna da direita (desktop)', slot: 'adSide' },
] as const;
export type PlacementKey = (typeof AD_PLACEMENTS)[number]['key'];
export const isPlacement = (v: unknown): v is PlacementKey => AD_PLACEMENTS.some((p) => p.key === v);

export const AD_KINDS = [['house', 'Da casa (só texto)'], ['image', 'Imagem, GIF ou vídeo'], ['html', 'Tag de terceiros (UOL etc.)']] as const;
export type AdKind = (typeof AD_KINDS)[number][0];

export interface Campaign {
  id?: string; name: string; advertiser: string; kind: AdKind; mediaId: string | null; html: string; href: string;
  placements: PlacementKey[]; weight: number; active: boolean; startsAt: string | null; endsAt: string | null;
}

/** Onde uma votação aparece e qual é a pergunta, a partir do JSON do conteúdo. */
export function pollInfo(key: string, c: { title: string; format: Format; data: Record<string, unknown> } | null, pinned?: { key: string; title: string } | null) {
  if (!c) return { q: pinned?.key === key ? pinned.title : key, where: pinned?.key === key ? 'Enquete fixada (desktop)' : 'Avulsa' };
  const label = FORMAT_LABEL[c.format];
  const d = c.data as Record<string, unknown>;
  if (c.format === 'guide' && Array.isArray(d.pages)) {
    const pages = d.pages as Record<string, unknown>[];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const t = (typeof p.title === 'string' && p.title) || (typeof p.quote === 'string' && p.quote) || '';
      if ((p.poll as { key?: string })?.key === key) return { q: t || c.title, where: `Guide · cap. ${i + 1} · ${c.title}` };
      if ((p.reactions as { key?: string })?.key === key) return { q: 'Reações' + (t ? ': ' + t : ''), where: `Guide · cap. ${i + 1} · ${c.title}` };
    }
  }
  if (c.format === 'materia') return { q: 'Termômetro POP', where: `Matéria · ${c.title}` };
  if (c.format === 'album') return { q: 'Nota dos leitores', where: `Álbum · ${c.title}` };
  return { q: c.title, where: label };
}
