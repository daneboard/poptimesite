'use client';
import type { ParedaoCard } from '@/lib/content/types';
import { MediaBox } from '@/components/base/Media';
import { usePoll } from '@/lib/client/hooks';
import { toneStyle } from './tone';

/** Paredão: 3 fotos, toque para votar. Sem link para a Central BBB (pausada). */
export function ParedaoCardView({ it }: { it: ParedaoCard }) {
  const { mine, view, vote } = usePoll(it.poll);
  return (
    <article className="card" style={toneStyle(it.tone)}>
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${it.options.length}, minmax(0, 1fr))`, gap: 2 }}>
        {it.options.map((o, i) => (
          <button key={i} type="button" onClick={() => vote(i)} aria-pressed={mine === i} disabled={it.poll.closed} style={{ border: 0, padding: 0, display: 'flex', flexDirection: 'column', background: 'transparent' }}>
            <MediaBox media={o.media} className="fade" style={{ flex: 1, width: '100%' }} badge={false} sizes="(min-width: 1150px) 160px, 33vw" />
            <div style={{ padding: '10px 6px', background: mine === i ? 'var(--sel)' : 'var(--soft)', transition: 'background-color .3s', alignSelf: 'stretch' }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{o.name}</div>
              <div className="H" style={{ fontSize: 24 }}>{view.voted ? view.options[i].pct + '%' : 'votar'}</div>
            </div>
          </button>
        ))}
      </div>
      <div style={{ padding: '14px 18px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="kick" style={{ opacity: 0.7 }}>{it.kicker}</span>
        <h2 className="H" style={{ fontSize: 36 }}>{it.title}</h2>
        <span style={{ fontSize: 11, opacity: 0.7 }}>{it.note}</span>
      </div>
    </article>
  );
}
