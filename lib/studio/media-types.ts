import type { Media } from '@/lib/content/types';

/**
 * Mídia escolhida no Studio. Compatível com `Media` (a prévia usa direto) e marcada com
 * `$media` = id da linha em `media`; ao gravar vira só {"$media": id}.
 */
export type MediaPick = Media & { $media: string };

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
  $media: g.id, kind: g.kind, src: g.src, webp: g.webp, video: g.video, poster: g.poster, audio: g.audio, youtube: g.youtube, w: g.w || undefined, h: g.h || undefined,
  color: g.color || undefined, thumb: g.thumb || undefined, alt: g.alt, credit: g.credit || undefined,
});

export const isPick = (v: unknown): v is MediaPick =>
  !!v && typeof v === 'object' && typeof (v as { $media?: unknown }).$media === 'string';
