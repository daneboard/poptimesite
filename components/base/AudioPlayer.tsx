'use client';
import '@videojs/react/audio/skin.css';
import { useEffect, useRef } from 'react';
import { I18nProvider } from '@videojs/react/i18n';
import { Audio, AudioPlayer as VjsAudioPlayer, AudioSkin } from '@videojs/react/audio';

/**
 * Barra de áudio do Video.js (skin padrão) da prévia em áudio. Toca ao abrir; sai da tela
 * ou outro áudio/vídeo ganha o som: pausa.
 */
export function AudioPlayer({ src, label }: { src: string; label: string }) {
  const a = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const el = a.current;
    if (!el) return;
    const claim = () => window.dispatchEvent(new CustomEvent('poptime-sound', { detail: el }));
    const other = (e: Event) => { if ((e as CustomEvent).detail !== el && !el.paused) el.pause(); };
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting && !el.paused) el.pause(); }, { threshold: 0 });
    if (el.parentElement) io.observe(el.closest('.media') || el.parentElement);
    el.addEventListener('play', claim);
    window.addEventListener('poptime-sound', other);
    el.play().catch(() => {});
    return () => { io.disconnect(); el.pause(); el.removeEventListener('play', claim); window.removeEventListener('poptime-sound', other); };
  }, []);

  return (
    <I18nProvider locale="pt-BR">
      <VjsAudioPlayer>
        <AudioSkin className="vjs-askin">
          <Audio mediaRef={a} src={src} preload="auto" aria-label={label} />
        </AudioSkin>
      </VjsAudioPlayer>
    </I18nProvider>
  );
}
