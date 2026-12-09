'use client';
import { useEffect, useRef, useState } from 'react';

let current: HTMLAudioElement | null = null;

/**
 * Prévia em áudio: o círculo de play do design toca e pausa. Só um áudio por vez,
 * e ele pausa sozinho quando o card sai da tela. Nada é baixado antes do toque.
 */
export function AudioPlay({ src, label }: { src: string; label: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) audio.current?.pause(); }, { threshold: 0 });
    io.observe(el);
    return () => { io.disconnect(); audio.current?.pause(); };
  }, []);

  const toggle = () => {
    if (!audio.current) {
      const a = new Audio(src);
      a.preload = 'auto';
      a.onplay = () => setOn(true);
      a.onpause = a.onended = () => setOn(false);
      audio.current = a;
    }
    const a = audio.current;
    if (a.paused) {
      if (current && current !== a) current.pause();
      current = a;
      a.play().catch(() => setOn(false));
    } else a.pause();
  };

  return (
    <button ref={ref} type="button" className="play" onClick={toggle} aria-pressed={on} aria-label={on ? 'Pausar ' + label : 'Ouvir ' + label} style={{ border: 0, padding: 0 }}>
      {on
        ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
        : <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l12 7-12 7z" /></svg>}
    </button>
  );
}
