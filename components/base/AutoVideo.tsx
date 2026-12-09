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
/**
 * O mesmo vídeo no card da home e na capa da matéria aberta: ao abrir, o do card pausa e o
 * da matéria segue do mesmo ponto, com o mesmo som; ao fechar, o card retoma de onde parou.
 */
const sync = new Map<string, { t: number; sound: boolean; at: number }>();
const fresh = (src: string) => { const s = sync.get(src); return s && Date.now() - s.at < 30 * 60_000 ? s : undefined; };

export function AutoVideo({ src, poster, label, sound, blur }: { src: string; poster?: string; label: string; sound?: boolean; blur?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [muted, setMuted] = useState(true);
  const [flash, setFlash] = useState(0);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const box = v.parentElement;
    const inArticle = !!v.closest('[data-article]');
    let seen = false; // está na tela
    let held = false; // card da home com a matéria aberta por cima
    const save = () => { if (v.currentTime > 0) sync.set(src, { t: v.currentTime, sound: !v.muted, at: Date.now() }); };
    const start = () => {
      if (held || !seen) return;
      v.play().then(() => box?.setAttribute('data-playing', '')).catch(() => {
        // som sem gesto recente: o navegador recusa; segue mudo
        if (!v.muted) { v.muted = true; setMuted(true); v.play().then(() => box?.setAttribute('data-playing', '')).catch(() => {}); }
      });
    };
    // retoma o ponto e o som do outro lado (card ↔ matéria)
    const adopt = () => {
      const s = fresh(src);
      if (!s) return;
      const seek = () => { try { v.currentTime = s.t; } catch { /* */ } };
      if (v.readyState >= 1) seek(); else v.addEventListener('loadedmetadata', seek, { once: true });
      if (s.sound) { v.muted = false; setMuted(false); setFlash(Date.now()); window.dispatchEvent(new CustomEvent('poptime-sound', { detail: v })); }
    };
    if (inArticle) adopt();
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting && e.intersectionRatio >= 0.6;
        if (seen) start();
        else { v.pause(); box?.removeAttribute('data-playing'); }
      },
      { threshold: [0, 0.6, 1] },
    );
    io.observe(v);
    const article = (e: Event) => {
      if (inArticle) return;
      if ((e as CustomEvent<boolean>).detail) {
        if (held) return;
        held = true;
        save();
        v.pause();
        box?.removeAttribute('data-playing');
      } else if (held) {
        held = false;
        // a capa da matéria grava ao sair; espera o quadro seguinte
        requestAnimationFrame(() => { adopt(); start(); });
      }
    };
    window.addEventListener('poptime-article', article);
    if (inArticle) v.addEventListener('timeupdate', save);
    // outro vídeo ganhou o som: este volta a ficar mudo
    const other = (e: Event) => { if ((e as CustomEvent).detail !== v) { v.muted = true; setMuted(true); setFlash(0); } };
    window.addEventListener('poptime-sound', other);
    return () => {
      if (inArticle) { save(); v.removeEventListener('timeupdate', save); }
      io.disconnect(); box?.removeAttribute('data-playing');
      window.removeEventListener('poptime-sound', other); window.removeEventListener('poptime-article', article);
    };
  }, [src]);

  // desfoque da base (degradê): o vídeo é copiado, pequeno, num canvas desfocado com máscara.
  // (backdrop-filter com máscara vira um retângulo cortado no Safari)
  useEffect(() => {
    const v = ref.current, c = canvas.current;
    if (!blur || !v || !c) return;
    const ctx = c.getContext('2d', { alpha: false });
    if (!ctx) return;
    let raf = 0, last = 0, alive = true;
    const draw = () => {
      const box = c.getBoundingClientRect();
      if (!v.videoWidth || !box.width) return;
      const w = 36, h = Math.max(1, Math.round((w * box.height) / box.width));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      // mesmo corte do object-fit: cover do vídeo
      const s = Math.max(w / v.videoWidth, h / v.videoHeight);
      const dw = v.videoWidth * s, dh = v.videoHeight * s;
      ctx.drawImage(v, (w - dw) / 2, (h - dh) / 2, dw, dh);
    };
    const tick = (t: number) => {
      if (!alive) return;
      if (t - last > 66) { last = t; try { draw(); } catch { /* quadro ainda indisponível */ } }
      if (!v.paused) raf = requestAnimationFrame(tick);
    };
    const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
    const once = () => { try { draw(); } catch { /* */ } };
    v.addEventListener('play', start);
    v.addEventListener('loadeddata', once);
    v.addEventListener('seeked', once);
    if (!v.paused) start();
    return () => { alive = false; cancelAnimationFrame(raf); v.removeEventListener('play', start); v.removeEventListener('loadeddata', once); v.removeEventListener('seeked', once); };
  }, [blur]);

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
      {blur && <canvas ref={canvas} className="fadeback" aria-hidden="true" width={36} height={40} />}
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
