'use client';
/**
 * Estado local do leitor (sem cadastro), igual ao protótipo: consentimento, votos,
 * reações, nota do álbum e progresso do quiz ficam neste aparelho (localStorage).
 * Contagens vêm do servidor e ficam só em memória.
 */
import { useSyncExternalStore } from 'react';

export type Consent = 'all' | 'essential' | null;
export interface QuizState { qi: number; qSel: number | null; qScore: number; qDone: boolean }

interface Persisted {
  consent: Consent;
  votes: Record<string, number | null>;
  quiz: Record<string, QuizState>;
}
interface State extends Persisted {
  ready: boolean;
  counts: Record<string, number[]>;
}

const KEY = 'poptime-v1';
const EMPTY: State = { ready: false, consent: null, votes: {}, quiz: {}, counts: {} };
let state: State = EMPTY;
const subs = new Set<() => void>();

function emit() { subs.forEach((f) => f()); }
function persist() {
  try {
    const p: Persisted = { consent: state.consent, votes: state.votes, quiz: state.quiz };
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch { /* modo privado / cota: segue só em memória */ }
}

export function initStore() {
  if (state.ready) return;
  let p: Partial<Persisted> = {};
  try { p = JSON.parse(window.localStorage.getItem(KEY) || '{}'); } catch { /* ignore */ }
  state = { ...state, ready: true, consent: p.consent ?? null, votes: p.votes || {}, quiz: p.quiz || {} };
  emit();
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => sel(state),
    () => sel(EMPTY),
  );
}

export function getState() { return state; }

export function setConsent(c: Exclude<Consent, null>) {
  state = { ...state, consent: c };
  persist(); emit();
}

export function setCounts(key: string, counts: number[]) {
  state = { ...state, counts: { ...state.counts, [key]: counts } };
  emit();
}

/**
 * Registra (ou troca / remove) o voto deste aparelho. Atualiza na hora (otimista) e
 * confirma no servidor, que devolve as contagens reais.
 */
export function castVote(
  key: string, option: number | null, base: number[] | undefined, size: number,
  kind: 'poll' | 'reaction' | 'rating' = 'poll',
) {
  const prev = state.votes[key];
  if (prev === option) return;
  const c = (state.counts[key] || base || new Array(size).fill(0)).slice();
  if (prev !== undefined && prev !== null && c[prev] > 0) c[prev]--;
  if (option !== null) c[option] = (c[option] || 0) + 1;
  state = { ...state, votes: { ...state.votes, [key]: option }, counts: { ...state.counts, [key]: c } };
  persist(); emit();
  fetch('/api/vote', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key, option, kind }),
    keepalive: true,
  })
    .then((r) => (r.ok ? (r.json() as Promise<{ counts?: number[] }>) : null))
    .then((j) => { if (j && Array.isArray(j.counts)) setCounts(key, j.counts); })
    .catch(() => { /* fica o otimista; o voto local permanece */ });
}

export function setQuiz(key: string, q: QuizState) {
  state = { ...state, quiz: { ...state.quiz, [key]: q } };
  persist(); emit();
}

/** Atualiza as contagens das votações que este aparelho já votou (cache curto no edge). */
export function refreshVoted(keys: string[]) {
  const mine = keys.filter((k) => state.votes[k] !== undefined && state.votes[k] !== null);
  if (!mine.length) return;
  fetch('/api/results?keys=' + encodeURIComponent(mine.join(',')))
    .then((r) => (r.ok ? (r.json() as Promise<{ counts?: Record<string, number[]> }>) : null))
    .then((j) => {
      if (!j || !j.counts) return;
      state = { ...state, counts: { ...state.counts, ...j.counts } };
      emit();
    })
    .catch(() => {});
}
