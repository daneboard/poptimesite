'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Tone } from '@/lib/color';
import type { PollRef, Side } from '@/lib/content/types';
import { useFeed } from '@/components/app/context';
import { usePoll } from '@/lib/client/hooks';
import { MediaBox } from '@/components/base/Media';
import { track } from '@/lib/client/analytics';
import { toneStyle } from './tone';
import { clickPager, keyPager } from '@/lib/client/clickPager';

/**
 * Guide: carrossel horizontal dentro do card, com segmentos de progresso. Cada página
 * tem a sua cor; o card e o fundo do app acompanham a página atual.
 */
export function GuideShell({ id, tones, children }: { id: string; tones: Tone[]; children: ReactNode }) {
  const [idx, setIdx] = useState(0);
  const { setGuideTone, bumpIdle } = useFeed();
  const raf = useRef(0);
  const seen = useRef(new Set<number>([0]));
  const tone = tones[idx] || tones[0];

  useEffect(() => { setGuideTone(id, tone); }, [id, tone, setGuideTone]);

  const onScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      setIdx(i);
      if (!seen.current.has(i)) {
        seen.current.add(i);
        track('guide_page', { id, n: i + 1 });
        if (seen.current.size === tones.length) track('guide_complete', { id });
      }
      bumpIdle();
    });
  }, [id, tones.length, bumpIdle]);

  return (
    <article className="card" style={toneStyle(tone, { transition: 'background-color .4s, color .4s' })}>
      <div style={{ flex: 'none', height: 44, boxSizing: 'border-box', padding: '0 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="kick">Guide</span>
        <div style={{ flex: 1, display: 'flex', gap: 3 }}>
          {tones.map((_, i) => <span key={i} className="seg" style={{ background: 'currentColor', opacity: i <= idx ? 1 : 0.25 }} />)}
        </div>
        <span className="kick">{idx + 1}/{tones.length}</span>
      </div>
      <div className="sb pager" tabIndex={0} aria-label="Páginas do guide (use ← e → para trocar)" onScroll={onScroll} onClick={clickPager()} onKeyDown={keyPager()} style={{ flex: 1, minHeight: 0, display: 'flex', overflowX: 'auto', overflowY: 'hidden', scrollSnapType: 'x mandatory', scrollBehavior: 'smooth' }}>
        {children}
      </div>
    </article>
  );
}

/** Versus dentro do guide (cartões de vidro lado a lado). */
export function GuideVersus({ a, b, poll }: { a: Side; b: Side; poll: PollRef }) {
  const { mine, view, vote } = usePoll(poll);
  return (
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
      {[a, b].map((sd, i) => (
        <button key={i} type="button" onClick={() => vote(i)} aria-pressed={mine === i} className="glass" style={{ position: 'relative', border: 0, padding: 0, borderRadius: 18, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: 'var(--soft)', textAlign: 'left' }}>
          <MediaBox media={sd.media} style={{ flex: 1, width: '100%' }} badge={false} sizes="(min-width: 1150px) 220px, 45vw" />
          <div style={{ padding: '10px 12px' }}>
            <div className="H" style={{ fontSize: 24 }}>{sd.name} {view.voted ? '· ' + view.options[i].pct + '%' : ''}</div>
            <div style={{ fontSize: 12, lineHeight: 1.4, opacity: 0.85 }}>{sd.line}</div>
          </div>
        </button>
      ))}
    </div>
  );
}
