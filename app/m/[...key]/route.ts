import { cfEnv } from '@/lib/server/cf';
import { MEDIA_FILE_RE, MEDIA_TYPES } from '@/lib/studio/media-key';

/**
 * Arquivos de mídia do R2. Nome com uuid: nunca muda, então cache "para sempre".
 * Vídeo e áudio respondem a Range (206): o Safari não toca vídeo sem isso.
 */
export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const file = (await params).key.join('/');
  if (!MEDIA_FILE_RE.test(file)) return new Response(null, { status: 404 });
  const bucket = cfEnv().MEDIA as R2Bucket | undefined;
  if (!bucket) return new Response(null, { status: 404 });
  const etagIn = req.headers.get('if-none-match');
  const rangeIn = req.headers.get('range');
  const obj = await bucket.get(file, {
    ...(etagIn ? { onlyIf: { etagDoesNotMatch: etagIn.replace(/^W\/|"/g, '') } } : null),
    ...(rangeIn && /^bytes=\d*-\d*$/.test(rangeIn) ? { range: req.headers } : null),
  });
  if (!obj) return new Response(null, { status: 404 });
  const headers = new Headers({
    'Content-Type': MEDIA_TYPES[file.slice(file.lastIndexOf('.') + 1)] || 'application/octet-stream',
    'Cache-Control': 'public, max-age=31536000, immutable',
    ETag: obj.httpEtag,
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'X-Content-Type-Options': 'nosniff',
  });
  if (!('body' in obj) || !obj.body) return new Response(null, { status: 304, headers });
  const r = obj.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (rangeIn && r) {
    const offset = r.suffix !== undefined ? obj.size - r.suffix : r.offset ?? 0;
    const length = r.suffix !== undefined ? r.suffix : r.length ?? obj.size - offset;
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    headers.set('Content-Length', String(length));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { headers });
}
