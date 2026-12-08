import { revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

/** Revalidação por tag chamada pelo cron (agendados) e pelo Studio. Protegida por segredo. */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new NextResponse(null, { status: 404 });
  const { tags } = (await req.json().catch(() => ({}))) as { tags?: string[] };
  for (const t of (tags || []).slice(0, 50)) if (/^[\w:-]{1,80}$/.test(t)) revalidateTag(t, { expire: 0 });
  return NextResponse.json({ ok: true });
}
