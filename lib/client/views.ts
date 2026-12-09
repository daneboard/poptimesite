'use client';
/**
 * Pageviews por conteúdo. Cada card é uma página (como a matéria de um site de notícias):
 * conta 1 pageview quando o card fica ao menos 50% na tela por 1 s, uma vez por sessão (aba).
 * Abrir a matéria do mesmo card não conta de novo; capítulos do guide também não.
 *
 * Vai para dois lugares:
 *  - GA4 (page_view com o endereço do conteúdo), só com "Aceitar tudo";
 *  - contagem própria (/api/view → total por conteúdo e dia, sem cookie nem identificação),
 *    que conta todos os leitores e alimenta o painel e o "Em alta".
 * A contagem própria junta tudo e envia de vez em quando (e ao sair da página): ~1 envio por visita.
 */
import { trackPageView } from './analytics';

export interface ViewInfo { id: string; slug: string; title: string; format: string; position?: number; list?: string }

const SS = 'pt:seen';
const FLUSH_MS = 45_000;
const MAX_DWELL = 10 * 60_000;

let seen: Set<string> | null = null;
function seenSet(): Set<string> {
  if (!seen) {
    try { seen = new Set(JSON.parse(sessionStorage.getItem(SS) || '[]') as string[]); } catch { seen = new Set(); }
  }
  return seen;
}

const pending = new Map<string, { v: number; ms: number }>();
let timer: ReturnType<typeof setTimeout> | undefined;
let wired = false;

function wire() {
  if (wired || typeof window === 'undefined') return;
  wired = true;
  window.addEventListener('pagehide', flushViews);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushViews(); });
}

function add(id: string, v: number, ms: number) {
  wire();
  const x = pending.get(id) || { v: 0, ms: 0 };
  x.v += v;
  x.ms = Math.min(MAX_DWELL, x.ms + ms);
  pending.set(id, x);
  if (!timer) timer = setTimeout(flushViews, FLUSH_MS);
}

/** Envia o que está juntado (sendBeacon sobrevive ao fechamento da aba). */
export function flushViews() {
  clearTimeout(timer);
  timer = undefined;
  if (!pending.size) return;
  const items = [...pending].map(([id, x]) => ({ id, v: x.v ? 1 : 0, ms: Math.round(x.ms) }));
  pending.clear();
  // text/plain: tipo que o sendBeacon manda sem pré-verificação (CORS)
  const body = JSON.stringify({ items });
  try {
    if (navigator.sendBeacon?.('/api/view', new Blob([body], { type: 'text/plain' }))) return;
  } catch { /* cai no fetch */ }
  fetch('/api/view', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
}

/** Pageview do conteúdo: 1 por sessão. Devolve true se contou agora. */
export function countView(info: ViewInfo): boolean {
  const s = seenSet();
  if (s.has(info.id)) return false;
  s.add(info.id);
  try { sessionStorage.setItem(SS, JSON.stringify([...s].slice(-500))); } catch { /* modo privado */ }
  trackPageView(info);
  add(info.id, 1, 0);
  return true;
}

/** Tempo que o conteúdo ficou na tela (card visível ou matéria aberta). */
export function addDwell(id: string, ms: number) {
  if (ms >= 1000) add(id, 0, Math.min(ms, MAX_DWELL));
}
