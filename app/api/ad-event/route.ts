import { type NextRequest } from 'next/server';
import { db } from '@/lib/supabase/server';
import { publicFromDb } from '@/lib/env';
import { clientIp, rateLimit, sameOrigin } from '@/lib/server/cf';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLACEMENTS = new Set(['feed', 'guide_chapter', 'article_mid', 'article_end', 'desktop_side']);

/** Impressão (≥50% visível por 1 s) e clique de anúncio → relatório do admin. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  let b: { type?: string; id?: string; placement?: string };
  try { b = await req.json(); } catch { return new Response(null, { status: 400 }); }
  if (!b.id || !UUID.test(b.id) || !PLACEMENTS.has(b.placement || '') || (b.type !== 'imp' && b.type !== 'click')) {
    return new Response(null, { status: 204 });
  }
  // teto folgado por IP: no celular, muita gente divide o mesmo IP (CGNAT)
  if (!(await rateLimit('RL_IP', 'ad:' + (clientIp(req) || '')))) return new Response(null, { status: 204 });
  if (publicFromDb()) await db().rpc('track_ad', { p_campaign: b.id, p_placement: b.placement, p_type: b.type });
  return new Response(null, { status: 204 });
}
