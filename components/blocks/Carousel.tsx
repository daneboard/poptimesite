'use client';
import { useEffect, useRef, useState } from 'react';
import type { Media, MediaSize } from '@/lib/content/types';
import { MediaBox } from '@/components/base/Media';

/**
 * Carrossel de fotos da matéria: desliza com o dedo (scroll-snap), setas no computador,
 * contador e pontos. Todas as fotos na mesma proporção; legenda e crédito da foto atual.
 */
export function Carousel({ items, ratio = '4 / 5', sizes, size = 'full' }: { items: { media: Media; caption?: string }[]; ratio?: string; sizes?: string; size?: MediaSize }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const n = items.length;

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setI(Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))))));
    };
    el.addEventListener('scroll', on, { passive: true });
    return () => { el.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, [n]);

  const go = (to: number) => {
    const el = track.current;
    if (!el) return;
    const t = Math.max(0, Math.min(n - 1, to));
    el.scrollTo({ left: t * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  const cur = items[i];
  return (
    <figure className={`crsl ${size}`} aria-roledescription="carrossel" aria-label={`Galeria com ${n} fotos`}>
      <div className="crsl-box">
        <div
          ref={track}
          className="crsl-track sb"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
          }}
        >
          {items.map((it, j) => (
            <div key={j} className="crsl-slide" role="group" aria-roledescription="foto" aria-label={`${j + 1} de ${n}`} aria-hidden={j !== i}>
              <MediaBox media={it.media} className="round" style={{ width: '100%', aspectRatio: ratio }} credit={false} sizes={sizes} />
            </div>
          ))}
        </div>
        <span className="crsl-count" aria-hidden="true">{i + 1}/{n}</span>
        {i > 0 && <button type="button" className="crsl-arrow prev" onClick={() => go(i - 1)} aria-label="Foto anterior">‹</button>}
        {i < n - 1 && <button type="button" className="crsl-arrow next" onClick={() => go(i + 1)} aria-label="Próxima foto">›</button>}
      </div>
      <div className="crsl-dots" aria-hidden="true">
        {items.map((_, j) => <button key={j} type="button" tabIndex={-1} className={j === i ? 'on' : ''} onClick={() => go(j)} />)}
      </div>
      {(cur?.caption || cur?.media.credit) && (
        <figcaption className="crsl-cap" aria-live="polite">
          {cur.caption && <span>{cur.caption}</span>}
          {cur.media.credit && <span className="crsl-credit">{cur.media.credit}</span>}
        </figcaption>
      )}
    </figure>
  );
}
