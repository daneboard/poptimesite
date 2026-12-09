'use client';
import '@videojs/react/video/skin.css';
import { useEffect, useRef } from 'react';
import { I18nProvider } from '@videojs/react/i18n';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';

/**
 * Vídeo no meio da matéria: player do Video.js (skin padrão), no tamanho real do arquivo
 * (proporção dele, sem corte). Sai da tela: pausa. Só um vídeo com som por vez.
 */
export function InlineVideo({ src, poster, label, ratio }: { src: string; poster?: string; label: string; ratio: string }) {
  const v = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting && !el.paused) el.pause(); }, { threshold: 0 });
    io.observe(el);
    // tocou com som: os outros vídeos ficam mudos
    const claim = () => { if (!el.muted) window.dispatchEvent(new CustomEvent('poptime-sound', { detail: el })); };
    const other = (e: Event) => { if ((e as CustomEvent).detail !== el && !el.paused) el.pause(); };
    const vol = () => { if (!el.paused) claim(); };
    el.addEventListener('play', claim);
    el.addEventListener('volumechange', vol);
    window.addEventListener('poptime-sound', other);
    return () => {
      io.disconnect(); el.removeEventListener('play', claim); el.removeEventListener('volumechange', vol);
      window.removeEventListener('poptime-sound', other);
    };
  }, []);

  return (
    // os toques no player não chegam aos gestos da matéria (fechar, trocar de card)
    <div className="vjs-box" style={{ aspectRatio: ratio }} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <I18nProvider locale="pt-BR">
        <VideoPlayer poster={poster}>
          <VideoSkin className="vjs-skin">
            <Video mediaRef={v} src={src} playsInline preload="metadata" aria-label={label || 'Vídeo'} fallback={null} />
          </VideoSkin>
        </VideoPlayer>
      </I18nProvider>
    </div>
  );
}
