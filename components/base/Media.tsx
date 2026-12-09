import type { CSSProperties, ReactNode } from 'react';
import type { Media } from '@/lib/content/types';
import { AutoVideo } from './AutoVideo';
import { AudioPlay } from './AudioPlay';
import { YouTubePlay } from './YouTubePlay';

const BADGE: Record<Media['kind'], [string, string] | null> = {
  video: ['i-video', 'Vídeo'],
  gif: ['i-gif', 'GIF'],
  photo: ['i-photo', 'Foto'],
  audio: ['i-audio', 'Áudio'],
  archive: ['i-archive', 'Foto de arquivo'],
  file: null,
};

export const PlayIcon = () => (
  <span className="play" aria-hidden="true">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z" /></svg>
  </span>
);

interface Props {
  media?: Media;
  /** classes extras do protótipo: "round", "fade", "heroIn" */
  className?: string;
  style?: CSSProperties;
  /** false = sem ícone de tipo; string = aria-label específico */
  badge?: boolean | string;
  badgeStyle?: CSSProperties;
  play?: boolean;
  credit?: boolean;
  /** largura de exibição para o srcset (px CSS) */
  sizes?: string;
  priority?: boolean;
  /** texto do placeholder quando não há arquivo (default: media.label) */
  placeholder?: ReactNode;
  /** vídeo de capa: controle de som ("toque para ativar o som") */
  sound?: boolean;
  /** miniatura parada (ex.: populares): só a imagem, sem vídeo, play, áudio ou YouTube */
  still?: boolean;
}

/**
 * Bloco de mídia do design: nunca tem corte reto (.fade), ícone do tipo num círculo
 * de 32px, crédito embaixo à direita só se preenchido. Sem arquivo, mostra o
 * placeholder exatamente como o protótipo.
 */
export function MediaBox({
  media, className = '', style, badge = true, badgeStyle, play, credit = true,
  sizes = '(min-width: 1150px) 480px, 100vw', priority = false, placeholder, sound, still,
}: Props) {
  const kind = media?.kind || 'photo';
  const b = badge && BADGE[kind];
  const showPlay = !still && (play ?? kind === 'video');
  const hasVideo = !still && !!media?.video;
  const hasImage = !!(media?.src || media?.avif || media?.webp);
  const bg = media?.thumb ? { backgroundImage: `url(${media.thumb})`, backgroundSize: 'cover' } : null;
  return (
    <div data-picture-slot="" className={('media ' + className).trim()} style={bg ? { ...bg, ...style } : style}>
      {hasVideo ? (
        <AutoVideo src={media!.video!} poster={media!.poster} label={media!.alt || ''} sound={sound} blur={/(^|\s)fade(\s|$)/.test(className)} />
      ) : hasImage ? (
        <picture>
          {media!.avif && <source type="image/avif" srcSet={media!.avif} sizes={sizes} />}
          {media!.webp && <source type="image/webp" srcSet={media!.webp} sizes={sizes} />}
          <img
            src={still && media!.poster ? media!.poster : media!.src}
            alt={media!.alt || ''}
            width={media!.w}
            height={media!.h}
            loading={priority ? 'eager' : 'lazy'}
            decoding={priority ? 'sync' : 'async'}
            fetchPriority={priority ? 'high' : 'auto'}
          />
        </picture>
      ) : null}
      {hasImage && /(^|\s)fade(\s|$)/.test(className) ? (
        // desfoque suave só na parte de baixo, por trás do degradê (ver .fadeblur no CSS);
        // no vídeo, vale até ele começar (depois o canvas .fadeback cobre com o quadro atual)
        <img className="fadeblur" src={media!.thumb || media!.src} alt="" aria-hidden="true" decoding="async" loading={priority ? 'eager' : 'lazy'} />
      ) : null}
      {b && (
        <span className={'badge ' + b[0]} role="img" aria-label={typeof badge === 'string' ? badge : b[1]} style={badgeStyle} />
      )}
      {still ? null : media?.youtube ? <YouTubePlay id={media.youtube} label={media.alt || ''} poster={media.poster || media.src} />
        : media?.audio ? <AudioPlay src={media.audio} label={media.alt || 'a prévia em áudio'} /> : showPlay && <PlayIcon />}
      {credit && media?.credit ? <span className="credit">{media.credit}</span> : null}
      {!hasVideo && !hasImage ? (placeholder ?? media?.label ?? null) : null}
    </div>
  );
}

/** Foto redonda de 28px dos autores; com dois, ficam sobrepostas. */
export function Avatar({ media }: { media?: Media }) {
  return (
    <div data-picture-slot="" className="av">
      {media?.src ? <img src={media.src} alt="" width={28} height={28} loading="lazy" decoding="async" /> : null}
    </div>
  );
}

export function AuthorPill({ authors, style }: { authors: { name: string; avatar?: Media }[]; style?: CSSProperties }) {
  if (!authors.length) return null;
  return (
    <div className="author" style={style}>
      {authors.map((a) => <Avatar key={a.name} media={a.avatar} />)}
      <span>{authors.map((a) => a.name).join(' e ')}</span>
    </div>
  );
}
