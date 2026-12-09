import type { Media } from '@/lib/content/types';

/**
 * Mídia escolhida no Studio. Compatível com `Media` (a prévia usa direto) e marcada com
 * `$media` = id da linha em `media`; ao gravar vira só {"$media": id}.
 */
export type MediaPick = Media & {
  $media: string;
  /** foto original (até 2400 px) e a área recortada dela, para recortar de novo sem perder nada */
  orig?: string;
  rect?: string;
};

/** "sx,sy,sw,sh" (px do original) → retângulo, ou undefined se inválido. */
export function parseRect(r?: string | null) {
  const n = (r || '').split(',').map(Number);
  return n.length === 4 && n.every((x) => Number.isFinite(x) && x >= 0) && n[2] > 0 && n[3] > 0 ? { sx: n[0], sy: n[1], sw: n[2], sh: n[3] } : undefined;
}

/** Linha da galeria (função search_media). */
export interface GalleryItem {
  id: string;
  kind: Media['kind'];
  src: string;
  webp?: string;
  video?: string;
  poster?: string;
  audio?: string;
  youtube?: string;
  orig?: string;
  rect?: string;
  w: number | null;
  h: number | null;
  color: string | null;
  thumb: string | null;
  alt: string;
  credit: string | null;
  createdAt: string;
  usedIn: string[];
}

export const pickFromGallery = (g: GalleryItem): MediaPick => ({
  $media: g.id, kind: g.kind, src: g.src, webp: g.webp, video: g.video, poster: g.poster, audio: g.audio, youtube: g.youtube, orig: g.orig, rect: g.rect, w: g.w || undefined, h: g.h || undefined,
  color: g.color || undefined, thumb: g.thumb || undefined, alt: g.alt, credit: g.credit || undefined,
});

export const isPick = (v: unknown): v is MediaPick =>
  !!v && typeof v === 'object' && typeof (v as { $media?: unknown }).$media === 'string';
