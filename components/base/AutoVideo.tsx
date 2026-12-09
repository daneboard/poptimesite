'use client';
import { useEffect, useRef } from 'react';

/**
 * Vídeo do feed: só toca (mudo, em loop) quando está visível; fora da tela fica
 * pausado e sem baixar nada (preload="none"). O ícone de play do design some
 * enquanto o vídeo roda.
 */
export function AutoVideo({ src, poster, label }: { src: string; poster?: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const box = v.parentElement;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.intersectionRatio >= 0.6) {
          v.play().then(() => box?.setAttribute('data-playing', '')).catch(() => {});
        } else {
          v.pause();
          box?.removeAttribute('data-playing');
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    io.observe(v);
    return () => { io.disconnect(); box?.removeAttribute('data-playing'); };
  }, []);
  return <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none" aria-label={label} />;
}
