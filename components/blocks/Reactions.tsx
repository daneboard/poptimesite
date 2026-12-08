'use client';
import type { ReactionsRef } from '@/lib/content/types';
import { useReactions } from '@/lib/client/hooks';

/** Reações dos capítulos do guide ("Real demais · 93"). Tocar de novo desfaz. */
export function Reactions({ r }: { r: ReactionsRef }) {
  const { mine, counts, pick } = useReactions(r.key, r.labels, r.counts);
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {r.labels.map((l, j) => (
        <button key={j} type="button" onClick={() => pick(j)} aria-pressed={mine === j} className="btn rx" style={{ background: mine === j ? 'rgba(127,127,127,.45)' : 'var(--soft)' }}>
          {l} · {counts[j] ?? 0}
        </button>
      ))}
    </div>
  );
}
