import 'server-only';
import { seedCounts } from '@/lib/content/seed';

/** Votos em memória para desenvolvimento (sem Supabase). Nunca usado em produção. */
const g = globalThis as unknown as { __ptDev?: { counts: Record<string, number[]>; votes: Map<string, number> } };
function store() {
  if (!g.__ptDev) g.__ptDev = { counts: seedCounts(), votes: new Map() };
  return g.__ptDev;
}

export function devVote(key: string, device: string, option: number | null): number[] | null {
  const s = store();
  const c = s.counts[key];
  if (!c) return null;
  const id = key + '|' + device;
  const prev = s.votes.get(id);
  if (prev === option) return c;
  if (prev !== undefined && c[prev] > 0) c[prev]--;
  if (option === null) s.votes.delete(id);
  else { c[option] = (c[option] || 0) + 1; s.votes.set(id, option); }
  return c;
}

export function devResults(keys: string[]): Record<string, number[]> {
  const s = store();
  return Object.fromEntries(keys.filter((k) => s.counts[k]).map((k) => [k, s.counts[k]]));
}
