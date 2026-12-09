'use client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { youtubeEmbed } from '@/lib/embed';

/**
 * Vídeo do YouTube dentro de uma mídia: até o toque, só a miniatura (já no R2) e o botão
 * de play; nada do YouTube carrega. No toque, o player (youtube-nocookie) entra por cima
 * e toca com som. Saiu da tela ou outro vídeo ganhou o som: o player é removido (para).
 */
export function YouTubePlay({ id, label }: { id: string; label: string }) {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!on) return;
    const box = ref.current?.parentElement || frame.current?.parentElement;
    box?.setAttribute('data-yt', '');
    let seen = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) seen = true;
      else if (seen) setOn(false);
    }, { threshold: 0 });
    if (box) io.observe(box);
    const other = (e: Event) => { if ((e as CustomEvent).detail !== frame.current) setOn(false); };
    window.addEventListener('poptime-sound', other);
    window.dispatchEvent(new CustomEvent('poptime-sound', { detail: frame.current }));
    return () => { io.disconnect(); box?.removeAttribute('data-yt'); window.removeEventListener('poptime-sound', other); };
  }, [on]);

  const start = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); setOn(true); };

  if (on) {
    return (
      <iframe
        ref={frame}
        className="yt-frame"
        src={youtubeEmbed(id, true)}
        title={label || 'Vídeo do YouTube'}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        onClick={(e) => e.stopPropagation()}
      />
    );
  }
  return (
    <button ref={ref} type="button" className="yt-play" onClick={start} aria-label={`Assistir no YouTube${label ? ': ' + label : ''}`}>
      <span className="yt-ic" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z" /></svg>
      </span>
      <span className="yt-t">Assistir</span>
    </button>
  );
}
