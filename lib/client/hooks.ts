'use client';
import { castVote, useStore } from './store';
import { pollView } from '@/lib/poll';
import type { PollRef } from '@/lib/content/types';

/** Estado de uma votação (enquete, versus, paredão, ranking, termômetro). */
export function usePoll(poll: PollRef) {
  const mine = useStore((s) => s.votes[poll.key]);
  const counts = useStore((s) => s.counts[poll.key]) || poll.counts;
  const view = pollView(poll.labels, counts, mine);
  return {
    mine: mine ?? null,
    view,
    vote: (i: number | null) => { if (!poll.closed) castVote(poll.key, i, poll.counts, poll.labels.length); },
  };
}

/** Reações (toggle), como react() do protótipo. */
export function useReactions(key: string, labels: string[], base: number[]) {
  const mine = useStore((s) => s.votes[key]);
  const counts = useStore((s) => s.counts[key]) || base;
  return {
    mine: mine ?? null,
    counts,
    pick: (i: number) => castVote(key, mine === i ? null : i, base, labels.length, 'reaction'),
  };
}

/** Nota de 1 a 5 (índice 0..4). */
export function useRating(key: string, base: number[]) {
  const mine = useStore((s) => s.votes[key]);
  const counts = useStore((s) => s.counts[key]) || base;
  return {
    stars: mine === undefined || mine === null ? 0 : mine + 1,
    counts,
    rate: (n: number) => castVote(key, n - 1, base, 5, 'rating'),
  };
}
