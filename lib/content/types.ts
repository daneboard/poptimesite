import type { RichNode } from '@/lib/rich';
import type { Tone, ToneKey } from '@/lib/color';

/** Barra do capítulo de dados: `h` = 0–100 (%); `label` = o que é; `value` = texto no lugar do % (ex.: "US$ 9,99"). */
export interface DataBar { h: number; op?: number; label?: string; value?: string }

export type Format =
  | 'guide' | 'enquete' | 'materia' | 'flash' | 'versus' | 'quiz' | 'ranking' | 'album' | 'paredao' | 'radar';
/** Chave da editoria (pílula cadastrada em Home e feed). */
export type Category = string;
export type MediaKind = 'photo' | 'gif' | 'video' | 'audio' | 'archive' | 'file';

/** Mídia já processada pelo pipeline do Studio (R2). Sem arquivo = placeholder do design. */
export interface Media {
  kind: MediaKind;
  /** texto do placeholder (quando não há arquivo), igual ao protótipo */
  label?: string;
  alt?: string;
  /** crédito: só aparece se preenchido */
  credit?: string;
  w?: number;
  h?: number;
  /** srcset AVIF/WebP ("url 480w, url 720w…") + url de fallback */
  avif?: string;
  webp?: string;
  src?: string;
  /** vídeo (MP4 H.264) e GIF convertido em MP4 */
  video?: string;
  poster?: string;
  audio?: string;
  /** vídeo do YouTube (id de 11 caracteres): a imagem é a miniatura; o player só carrega ao tocar */
  youtube?: string;
  /** cor dominante extraída no upload */
  color?: string;
  /** placeholder minúsculo (data URI) enquanto carrega */
  thumb?: string;
}

/** Post de rede social colado por link (X, Instagram, TikTok, Threads, Spotify, YouTube…). */
export interface Embed {
  url: string;
  /** legenda opcional embaixo */
  caption?: string;
}

export interface Author {
  id: string;
  slug: string;
  name: string;
  avatar?: Media;
}

/** Votação ligada a um conteúdo. `key` é único no site: "<contentId>:<pollKey>". */
export interface PollRef {
  key: string;
  labels: string[];
  counts?: number[];
  closed?: boolean;
}

export interface ReactionsRef {
  key: string;
  labels: string[];
  counts: number[];
}

export interface Side {
  name: string;
  line: string;
  media: Media;
}

interface CardBase {
  id: string;
  slug: string;
  title: string;
  kicker: string;
  tone: Tone;
  toneKey?: ToneKey;
  cats: Category[];
  keywords: string[];
  authors: Author[];
  publishedAt: string;
  /** última edição (buscadores: dateModified) */
  updatedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export type GuidePage =
  | { type: 'cover'; tone: Tone; media: Media; chaptersLabel: string }
  | { type: 'text'; tone: Tone; media: Media; label: string; title: string; text: string; rich?: RichNode; reactions?: ReactionsRef }
  /** Capítulo de dados: barras com nome e valor (0–100%) viram lista horizontal; sem nome, colunas (antigo). */
  | { type: 'data'; tone: Tone; media: Media; label: string; title: string; bars: DataBar[]; source: string }
  | { type: 'ad'; tone: Tone; creative?: AdCreative }
  | { type: 'poll'; tone: Tone; media: Media; label: string; title: string; poll: PollRef }
  | { type: 'versus'; tone: Tone; label: string; title: string; a: Side; b: Side; poll: PollRef }
  | { type: 'opinion'; tone: Tone; media: Media; label: string; quote: string; reactions?: ReactionsRef }
  | { type: 'community'; tone: Tone; label: string; title: string; poll?: PollRef; highlight?: { handle: string; text: string } }
  /** afirmação para votar Verdadeiro/Falso; `answer` (0 = verdadeiro, 1 = falso) e a explicação aparecem depois do voto */
  | { type: 'truefalse'; tone: Tone; media: Media; label: string; title: string; poll: PollRef; answer?: 0 | 1 | null; explain?: string }
  | { type: 'embed'; tone: Tone; label: string; title: string; embed: Embed };

export type MediaSize = 'full' | 'medium' | 'small';

/** Conteúdo publicado para índices (sitemap, RSS, llms.txt). */
export interface IndexItem {
  slug: string; format: Format; title: string; kicker: string;
  description?: string; publishedAt: string; updatedAt?: string; image?: string;
}

export type ArticleBlock =
  | { type: 'p'; text: string; rich?: RichNode }
  /** `size`: largura no texto (inteira, média, pequena); a altura segue o recorte */
  | { type: 'media'; media: Media; height?: number; size?: MediaSize }
  /** carrossel de fotos: todas na mesma proporção (`ratio` "4:5", "1:1", "3:2" ou "16:9") */
  | { type: 'gallery'; items: { media: Media; caption?: string }[]; ratio?: string; size?: MediaSize }
  | { type: 'quote'; text: string }
  | { type: 'termometro'; poll: PollRef }
  | { type: 'embed'; embed: Embed }
  | { type: 'ad'; slot: 'article_mid' | 'article_end'; creative?: AdCreative };

export interface GuideCard extends CardBase { format: 'guide'; pages: GuidePage[]; /** linha fina: aparece na capa */ dek?: string }
export interface EnqueteCard extends CardBase { format: 'enquete'; media: Media; poll: PollRef }
export interface MateriaCard extends CardBase {
  format: 'materia';
  media: Media;
  hero: Media;
  dek: string;
  readMin: number;
  body: ArticleBlock[];
}
export interface FlashCard extends CardBase { format: 'flash'; media: Media; bullets: string[] }
export interface VersusCard extends CardBase { format: 'versus'; a: Side; b: Side; poll: PollRef }
export interface QuizCard extends CardBase {
  format: 'quiz';
  questions: { q: string; o: string[]; c: number; media: Media }[];
  resultMedia: Media;
  verdicts: string[];
}
export interface RankingCard extends CardBase {
  format: 'ranking';
  items: { title: string; artist: string; media: Media }[];
  poll: PollRef;
}
export interface AlbumCard extends CardBase {
  format: 'album';
  media: Media;
  scoreLabel: string;
  rating: { key: string; counts: number[] };
}
export interface ParedaoCard extends CardBase {
  format: 'paredao';
  options: { name: string; media: Media }[];
  poll: PollRef;
  note: string;
}
export interface RadarCard extends CardBase { format: 'radar'; items: { label: string; title: string; media: Media }[] }

export type ContentCard =
  | GuideCard | EnqueteCard | MateriaCard | FlashCard | VersusCard | QuizCard
  | RankingCard | AlbumCard | ParedaoCard | RadarCard;

/** Criativo de publicidade já escolhido para um espaço (rotação/cadência feitas no servidor). */
export interface AdCreative {
  id: string;
  kind: 'house' | 'image' | 'gif' | 'video' | 'html';
  label: string;
  media?: Media;
  href?: string;
  html?: string;
  advertiser?: string;
}

export interface AdCard {
  format: 'ad';
  id: string;
  creative: AdCreative;
}

export type FeedItem = ContentCard | AdCard;

export type ColorMode = 'auto' | 'preset' | 'neutro';

export interface Pill { key: string; label: string; visible: boolean }

export interface AppSettings {
  tintPercent: number;
  hintSeconds: number;
  glass: boolean;
  photoBlend: boolean;
  toss: boolean;
  desktopKeys: boolean;
  colorMode: ColorMode;
  pills: Pill[];
  noResultSuggestions: string[];
  synonyms: { from: string; to: string }[];
}

export interface PopularItem { id: string; formatLabel: string; title: string; media: Media }

export interface DesktopAds { side?: AdCreative }

export interface FeedData {
  items: FeedItem[];
  settings: AppSettings;
  popular: PopularItem[];
  pinned?: { title: string; poll: PollRef };
  ads: {
    guideChapter?: AdCreative;
    articleMid?: AdCreative;
    articleEnd?: AdCreative;
    desktopSide?: AdCreative;
  };
}

export const FORMAT_LABEL: Record<Format, string> = {
  guide: 'Guide', enquete: 'Enquete', materia: 'Matéria', flash: 'Flash', versus: 'Versus',
  quiz: 'Quiz', ranking: 'Ranking', album: 'Álbum', paredao: 'BBB', radar: 'Radar',
};
