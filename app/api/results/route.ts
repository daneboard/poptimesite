import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase/server';
import { publicFromDb } from '@/lib/env';
import { devResults } from '@/lib/server/devstore';
import { microMany } from '@/lib/server/microcache';

const KEY_RE = /^[\w.:-]{1,120}$/;

/** Contagens de várias votações. Cache curto no edge (5 s + SWR) para aguentar pico. */
export async function GET(req: NextRequest) {
  const keys = (req.nextUrl.searchParams.get('keys') || '').split(',').filter((k) => KEY_RE.test(k)).slice(0, 50);
  if (!keys.length) return NextResponse.json({ counts: {} });
  let counts: Record<string, number[]> = {};
  if (publicFromDb()) {
    // 3 s por votação na memória da instância: com 20 mil pessoas, o banco recebe poucas consultas
    try {
      counts = await microMany('poll:', keys, 3000, async (missing) => {
        const { data, error } = await db().rpc('poll_results', { p_keys: missing });
        if (error) throw new Error(error.message);
        return Object.fromEntries((data as { key: string; counts: (number | string)[] }[]).map((r) => [r.key, r.counts.map(Number)]));
      });
    } catch {
      return NextResponse.json({ error: 'server' }, { status: 500 });
    }
  } else {
    counts = devResults(keys);
  }
  return NextResponse.json({ counts }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=30' } });
}
