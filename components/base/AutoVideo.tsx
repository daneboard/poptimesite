'use client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';

const SPEAKER_OFF = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M22 9l-6 6M16 9l6 6" /></svg>
);
const SPEAKER_ON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>
);

/**
 * Vídeo do feed: só toca (mudo, em loop) quando está visível; fora da tela fica
 * pausado e sem baixar nada (preload="none"). O ícone de play do design some
 * enquanto o vídeo roda.
 * Com `sound` (vídeo de capa): "Toque para ativar o som" no centro; depois, tocar no
 * vídeo liga/desliga o som. Só um vídeo com som por vez.
 */
export function AutoVideo({ src, poster, label, sound }: { src: string; poster?: string; label: string; sound?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [flash, setFlash] = useState(0);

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
    // outro vídeo ganhou o som: este volta a ficar mudo
    const other = (e: Event) => { if ((e as CustomEvent).detail !== v) { v.muted = true; setMuted(true); setFlash(0); } };
    window.addEventListener('poptime-sound', other);
    return () => { io.disconnect(); box?.removeAttribute('data-playing'); window.removeEventListener('poptime-sound', other); };
  }, []);

  const toggle = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    setFlash(Date.now());
    if (!v.muted) {
      window.dispatchEvent(new CustomEvent('poptime-sound', { detail: v }));
      v.play().catch(() => {});
    }
  };

  return (
    <>
      <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none" aria-label={label} />
      {sound && (muted && !flash ? (
        <button type="button" className="snd" onClick={toggle} aria-label="Ativar o som do vídeo">
          {SPEAKER_OFF}<span><span className="t-touch">Toque</span><span className="t-mouse">Clique</span> para ativar o som</span>
        </button>
      ) : (
        <button type="button" className="snd-area" onClick={toggle} aria-label={muted ? 'Ativar o som do vídeo' : 'Silenciar o vídeo'} aria-pressed={!muted}>
          {flash ? <span key={flash} className="snd-ic">{muted ? SPEAKER_OFF : SPEAKER_ON}</span> : null}
        </button>
      ))}
    </>
  );
}
