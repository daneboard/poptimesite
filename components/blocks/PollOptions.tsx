'use client';
import type { PollRef } from '@/lib/content/types';
import { usePoll } from '@/lib/client/hooks';
import { track } from '@/lib/client/analytics';

type Variant = 'card' | 'termo' | 'fixa';

/**
 * Enquete sem cadastro: antes do voto, botões; depois, barras com o resultado.
 * Três aparências do protótipo: card (feed/guide), termo (Termômetro POP da matéria)
 * e fixa (enquete fixada da lateral do desktop).
 */
export function PollOptions({ poll, variant = 'card' }: { poll: PollRef; variant?: Variant }) {
  const { view, vote } = usePoll(poll);
  const pick = (i: number) => { vote(i); track('vote', { key: poll.key }); };

  if (!view.voted) {
    if (variant === 'termo') {
      return (
        <div style={{ display: 'flex', gap: 6 }}>
          {view.options.map((o, i) => (
            <button key={i} type="button" onClick={() => pick(i)} className="btn" style={{ flex: 1, padding: 0, background: 'rgba(255,255,255,.12)' }} disabled={poll.closed}>{o.label}</button>
          ))}
        </div>
      );
    }
    return (
      <>
        {view.options.map((o, i) => (
          <button
            key={i} type="button" onClick={() => pick(i)} className="opt" disabled={poll.closed}
            style={variant === 'fixa' ? { background: 'rgba(255,255,255,.08)', color: '#FFFFFF', minHeight: 40, fontSize: 14 } : { background: 'var(--soft)' }}
          >{o.label}</button>
        ))}
      </>
    );
  }

  const barBg = variant === 'card' ? 'var(--soft)' : variant === 'termo' ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.08)';
  const fill = variant === 'card' ? 'var(--fg)' : '#FFFFFF';
  return (
    <>
      {view.options.map((o, i) => (
        <div key={i} className="bar pop" style={variant === 'fixa' ? { background: barBg, height: 40 } : { background: barBg }}>
          <i className="grow" style={{ width: o.pct + '%', background: fill, opacity: o.op }} />
          <span><span>{o.label}{o.mark}</span><span>{o.pct}%</span></span>
        </div>
      ))}
      {variant === 'fixa' && <span style={{ fontSize: 11, opacity: 0.6 }}>{view.totalLabel}</span>}
    </>
  );
}
