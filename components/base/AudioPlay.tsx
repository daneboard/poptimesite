'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';

// a barra do Video.js só baixa no primeiro toque
const AudioPlayer = dynamic(() => import('./AudioPlayer').then((m) => m.AudioPlayer), { ssr: false });

/**
 * Prévia em áudio: o círculo de play do design. No toque, vira a barra de áudio do
 * Video.js (play/pausa, tempo, volume) e começa a tocar. Nada é baixado antes do toque.
 */
export function AudioPlay({ src, label }: { src: string; label: string }) {
  const [on, setOn] = useState(false);

  if (on) {
    return (
      <div className="vjs-abar" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <AudioPlayer src={src} label={'Ouvir ' + label} />
      </div>
    );
  }
  return (
    <button
      type="button" className="play" style={{ border: 0, padding: 0 }} aria-label={'Ouvir ' + label}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOn(true); }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l12 7-12 7z" /></svg>
    </button>
  );
}
