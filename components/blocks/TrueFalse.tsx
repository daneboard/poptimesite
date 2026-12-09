'use client';
import type { PollRef } from '@/lib/content/types';
import { usePoll } from '@/lib/client/hooks';
import { track } from '@/lib/client/analytics';

const CHECK = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const CROSS = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>;

/**
 * Verdadeiro ou falso (página do guide): dois botões grandes; depois do voto, o que a
 * comunidade respondeu e, se a redação marcou a resposta certa, "Acertou/Errou" e a explicação.
 */
export function TrueFalse({ poll, answer, explain }: { poll: PollRef; answer?: 0 | 1 | null; explain?: string }) {
  const { view, vote, mine } = usePoll(poll);
  const pick = (i: number) => { vote(i); track('vote', { key: poll.key }); };
  const known = answer === 0 || answer === 1;

  if (!view.voted) {
    return (
      <div className="tf">
        {[0, 1].map((i) => (
          <button key={i} type="button" className="tf-btn" onClick={() => pick(i)} disabled={poll.closed}>
            {i === 0 ? CHECK : CROSS}<span>{view.options[i]?.label || (i === 0 ? 'Verdadeiro' : 'Falso')}</span>
          </button>
        ))}
      </div>
    );
  }

  const right = known && mine === answer;
  return (
    <div className="tf-out pop" role="status">
      {known && (
        <div className={`tf-verdict${right ? ' ok' : ''}`}>
          {right ? CHECK : CROSS}
          <span>{right ? 'Acertou!' : 'Errou!'} É {answer === 0 ? 'verdade' : 'falso'}.</span>
        </div>
      )}
      {view.options.map((o, i) => (
        <div key={i} className="bar" style={{ background: 'var(--soft)' }}>
          <i className="grow" style={{ width: o.pct + '%', background: 'var(--fg)', opacity: known && i === answer ? 0.42 : o.op }} />
          <span><span>{o.label}{o.mark}</span><span>{o.pct}%</span></span>
        </div>
      ))}
      {explain ? <p className="tf-why">{explain}</p> : null}
    </div>
  );
}
