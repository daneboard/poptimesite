'use client';
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

const PLAY = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l12 7-12 7z" /></svg>;
const PAUSE = <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2" /><rect x="14" y="5" width="4" height="14" rx="1.2" /></svg>;
const SOUND_ON = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>;
const SOUND_OFF = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M22 9l-6 6M16 9l6 6" /></svg>;

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

/**
 * Vídeo no meio da matéria, no tamanho real (proporção do arquivo, sem corte nem zoom),
 * dentro do bloco arredondado com borda do design. Controles do site (não os do navegador):
 * play/pausa, barra para avançar/voltar arrastando, tempo e som. Sai da tela: pausa.
 */
export function InlineVideo({ src, poster, label, ratio }: { src: string; poster?: string; label: string; ratio: string }) {
  const v = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [shown, setShown] = useState(true);
  const hide = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dragging = useRef(false);

  const poke = () => {
    setShown(true);
    clearTimeout(hide.current);
    hide.current = setTimeout(() => { if (!dragging.current && v.current && !v.current.paused) setShown(false); }, 2600);
  };

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    // os metadados podem chegar antes da hidratação (o evento já passou)
    if (el.readyState >= 1 && Number.isFinite(el.duration)) setDur(el.duration);
    if (el.muted) setMuted(true);
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting && !el.paused) el.pause(); }, { threshold: 0 });
    io.observe(el);
    // outro vídeo ganhou o som: este fica mudo
    const other = (e: Event) => { if ((e as CustomEvent).detail !== el && !el.muted) { el.muted = true; setMuted(true); } };
    window.addEventListener('poptime-sound', other);
    return () => { io.disconnect(); window.removeEventListener('poptime-sound', other); clearTimeout(hide.current); };
  }, []);

  const toggle = () => {
    const el = v.current;
    if (!el) return;
    if (el.paused) {
      if (!el.muted) window.dispatchEvent(new CustomEvent('poptime-sound', { detail: el }));
      el.play().catch(() => {});
    } else el.pause();
    poke();
  };

  const toggleSound = () => {
    const el = v.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
    if (!el.muted) window.dispatchEvent(new CustomEvent('poptime-sound', { detail: el }));
    poke();
  };

  const seekTo = (clientX: number) => {
    const el = v.current, b = bar.current;
    if (!el || !b || !dur) return;
    const r = b.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    el.currentTime = x * dur;
    setT(x * dur);
  };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekTo(e.clientX);
    poke();
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => { if (dragging.current) seekTo(e.clientX); };
  const up = () => { dragging.current = false; poke(); };

  const pct = dur ? (t / dur) * 100 : 0;
  return (
    <div className={`media round vplayer${playing ? ' on' : ''}${shown || !playing ? ' ctl' : ''}`} style={{ aspectRatio: ratio }} onPointerMove={poke}>
      <video
        ref={v} src={src} poster={poster} playsInline preload="metadata" aria-label={label || 'Vídeo'}
        disablePictureInPicture controlsList="nodownload nofullscreen noremoteplayback noplaybackrate"
        onPlay={() => { setPlaying(true); poke(); }}
        onPause={() => { setPlaying(false); setShown(true); }}
        onEnded={() => { setPlaying(false); setShown(true); }}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDur(e.currentTarget.duration)}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDur(e.currentTarget.duration)}
        onTimeUpdate={(e) => { if (!dragging.current) setT(e.currentTarget.currentTime); }}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onClick={toggle}
      />
      {!playing && (
        <button type="button" className="vp-big" onClick={toggle} aria-label="Reproduzir o vídeo">{PLAY}</button>
      )}
      <div className="vp-bar" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="vp-btn" onClick={toggle} aria-label={playing ? 'Pausar' : 'Reproduzir'}>{playing ? PAUSE : PLAY}</button>
        <div
          ref={bar} className="vp-track" role="slider" tabIndex={0} aria-label="Posição do vídeo"
          aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(t)} aria-valuetext={`${fmt(t)} de ${fmt(dur)}`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onKeyDown={(e) => {
            const el = v.current;
            if (!el || !dur) return;
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault(); e.stopPropagation();
              el.currentTime = Math.min(dur, Math.max(0, el.currentTime + (e.key === 'ArrowRight' ? 5 : -5)));
              poke();
            }
          }}
        >
          <i className="vp-fill" style={{ width: pct + '%' }} />
          <i className="vp-knob" style={{ left: pct + '%' }} />
        </div>
        <span className="vp-time">{fmt(t)} / {fmt(dur)}</span>
        <button type="button" className="vp-btn" onClick={toggleSound} aria-label={muted ? 'Ativar o som' : 'Silenciar'} aria-pressed={!muted}>{muted ? SOUND_OFF : SOUND_ON}</button>
      </div>
    </div>
  );
}
