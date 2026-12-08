'use client';
import type { Media, PollRef } from '@/lib/content/types';
import { MediaBox } from '@/components/base/Media';
import { usePoll } from '@/lib/client/hooks';

/** Ranking da comunidade: +1 em uma música (tocar de novo desfaz). */
export function RankingList({ items, poll }: { items: { title: string; artist: string; media: Media }[]; poll: PollRef }) {
  const { mine, vote } = usePoll(poll);
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
      {items.map((x, i) => (
        <button key={i} type="button" onClick={() => vote(mine === i ? null : i)} aria-pressed={mine === i} className="rank-row" style={{ background: mine === i ? 'var(--sel2)' : 'var(--soft)' }}>
          <MediaBox media={x.media} badge="Prévia em áudio" badgeStyle={{ left: 13, top: 13 }} placeholder="" sizes="58px" style={{ width: 58, height: 58, borderRadius: 12, fontSize: 9 }} />
          <span className="H" style={{ fontSize: 32, width: 20 }}>{i + 1}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{x.title}</span>
            <span style={{ display: 'block', fontSize: 12, opacity: 0.7 }}>{x.artist}</span>
          </span>
          <span style={{ fontSize: 12, fontWeight: 700 }}>{mine === i ? 'seu voto ✓' : '+1'}</span>
        </button>
      ))}
    </div>
  );
}
