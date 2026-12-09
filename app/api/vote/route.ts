import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase/server';
import { publicFromDb } from '@/lib/env';
import { DEVICE_COOKIE, hmac, ipHash, isUuid, newDeviceId } from '@/lib/server/device';
import { clientIp, rateLimit, sameOrigin } from '@/lib/server/cf';
import { devVote } from '@/lib/server/devstore';

const KEY_RE = /^[\w.:-]{1,120}$/;

/** Voto sem cadastro: 1 por aparelho (cookie anônimo), limite por IP, troca e remoção. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'origin' }, { status: 403 });

  let body: { key?: unknown; option?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'json' }, { status: 400 }); }
  const key = typeof body.key === 'string' && KEY_RE.test(body.key) ? body.key : null;
  const option = body.option === null ? null : Number.isInteger(body.option) && (body.option as number) >= 0 && (body.option as number) < 12 ? (body.option as number) : undefined;
  if (!key || option === undefined) return NextResponse.json({ error: 'input' }, { status: 400 });

  const ip = clientIp(req);
  let device = req.cookies.get(DEVICE_COOKIE)?.value;
  const fresh = !isUuid(device);
  if (fresh) device = newDeviceId();
  // limite por aparelho (20/min) + teto folgado por IP: no celular, muita gente divide o mesmo IP (CGNAT)
  const [okDevice, okIp] = await Promise.all([
    fresh ? rateLimit('RL_NEW', 'n:' + (ip || 'unknown')) : rateLimit('RL_VOTE', 'd:' + device),
    rateLimit('RL_IP', 'v:' + (ip || 'unknown')),
  ]);
  if (!okDevice || !okIp) return NextResponse.json({ error: 'rate' }, { status: 429 });
  const deviceHash = await hmac('d:' + device);

  let counts: number[] | null = null;
  if (publicFromDb()) {
    const { data, error } = await db().rpc('cast_vote', { p_key: key, p_device: deviceHash, p_option: option, p_ip: await ipHash(ip) });
    if (error) {
      const status = error.message.includes('poll_closed') ? 409 : error.message.includes('poll_not_found') ? 404 : error.message.includes('bad_option') ? 400 : 500;
      if (status === 500) console.error('cast_vote', error.message);
      return NextResponse.json({ error: status === 500 ? 'server' : error.message }, { status });
    }
    counts = (data as (number | string)[]).map(Number);
  } else {
    counts = devVote(key, deviceHash, option);
    if (!counts) return NextResponse.json({ error: 'poll_not_found' }, { status: 404 });
  }

  const res = NextResponse.json({ counts }, { headers: { 'cache-control': 'no-store' } });
  if (fresh) {
    res.cookies.set(DEVICE_COOKIE, device!, { httpOnly: true, secure: true, sameSite: 'lax', path: '/api', maxAge: 60 * 60 * 24 * 400 });
  }
  return res;
}
