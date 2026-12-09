'use client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import dynamic from 'next/dynamic';

// o player (Video.js + adaptador do YouTube) só baixa no primeiro toque em "Assistir"
const YouTubePlayer = dynamic(() => import('./YouTubePlayer').then((m) => m.YouTubePlayer), { ssr: false });

/**
 * Vídeo do YouTube dentro de uma mídia: até o toque, só a miniatura (já no R2) e o botão
 * de play; nada do YouTube carrega. No toque, o player do Video.js (com o vídeo pelo
 * youtube-nocookie) entra por cima e toca. Saiu da tela ou outro vídeo ganhou o som:
 * o player é removido (para).
 */
export function YouTubePlay({ id, label, poster }: { id: string; label: string; poster?: string }) {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const token = useRef<object>({});

  useEffect(() => {
    if (!on) return;
    const media = box.current?.parentElement;
    media?.setAttribute('data-yt', '');
    let seen = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) seen = true;
      else if (seen) setOn(false);
    }, { threshold: 0 });
    if (media) io.observe(media);
    const me = token.current;
    const other = (e: Event) => { if ((e as CustomEvent).detail !== me) setOn(false); };
    window.addEventListener('poptime-sound', other);
    window.dispatchEvent(new CustomEvent('poptime-sound', { detail: me }));
    return () => { io.disconnect(); media?.removeAttribute('data-yt'); window.removeEventListener('poptime-sound', other); };
  }, [on]);

  const start = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); setOn(true); };

  if (on) {
    return (
      <div ref={box} className="vjs-yt" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <YouTubePlayer id={id} label={label} poster={poster} />
      </div>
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
