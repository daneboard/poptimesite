'use client';
import type { VersusCard } from '@/lib/content/types';
import { MediaBox } from '@/components/base/Media';
import { usePoll } from '@/lib/client/hooks';
import { toneStyle } from './tone';

/** Versus do feed: toca na foto para votar; mostra % depois. */
export function VersusCardView({ it }: { it: VersusCard }) {
  const { mine, view, vote } = usePoll(it.poll);
  const sides = [it.a, it.b];
  return (
    <article className="card" style={toneStyle(it.tone)}>
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        {sides.map((sd, i) => (
          <button key={i} type="button" onClick={() => vote(i)} aria-pressed={mine === i} className="pick">
            <MediaBox media={sd.media} className="fade" style={{ flex: 1, width: '100%' }} badge={false} sizes="(min-width: 1150px) 240px, 50vw" />
            <div style={{ padding: '12px 14px', background: mine === i ? 'var(--sel)' : 'var(--soft)', transition: 'background-color .3s', alignSelf: 'stretch' }}>
              <div className="H" style={{ fontSize: 26 }}>{sd.name} {view.voted ? '· ' + view.options[i].pct + '%' : ''}</div>
              <div style={{ fontSize: 12, lineHeight: 1.4, opacity: 0.85 }}>{sd.line}</div>
            </div>
          </button>
        ))}
      </div>
      <div style={{ padding: '14px 18px 18px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="kick" style={{ opacity: 0.7 }}>{it.kicker} · {view.voted ? view.totalLabel : 'toque na foto'}</span>
        <h2 className="H" style={{ fontSize: 34 }}>{it.title}</h2>
      </div>
    </article>
  );
}
