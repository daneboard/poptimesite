import { type NextRequest } from 'next/server';
import { db } from '@/lib/supabase/server';
import { publicFromDb } from '@/lib/env';
import { clientIp, rateLimit, sameOrigin } from '@/lib/server/cf';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_MS = 10 * 60_000;

/**
 * Pageviews próprias (lib/client/views.ts): o navegador junta e manda em lote.
 * Só totais por conteúdo e dia; nada de cookie, IP guardado ou identificação do leitor.
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  let b: { items?: { id?: unknown; v?: unknown; ms?: unknown }[] };
  try { b = JSON.parse(await req.text()); } catch { return new Response(null, { status: 400 }); }
  const seen = new Set<string>();
  const items = (Array.isArray(b?.items) ? b.items : []).slice(0, 80).flatMap((x) => {
    const id = typeof x?.id === 'string' ? x.id.toLowerCase() : '';
    if (!UUID.test(id) || seen.has(id)) return [];
    seen.add(id);
    const ms = Math.max(0, Math.min(MAX_MS, Math.round(Number(x.ms) || 0)));
    return [{ id, v: x.v ? 1 : 0, ms }];
  }).filter((x) => x.v || x.ms);
  if (!items.length) return new Response(null, { status: 204 });
  if (!(await rateLimit('RL_IP', 'vw:' + (clientIp(req) || '')))) return new Response(null, { status: 204 });
  if (publicFromDb()) {
    const { error } = await db().rpc('track_views', { p_ids: items.map((x) => x.id), p_views: items.map((x) => x.v), p_ms: items.map((x) => x.ms) });
    if (error) console.warn('track_views', error.message);
  }
  return new Response(null, { status: 204 });
}
