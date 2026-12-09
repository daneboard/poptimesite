import { cfEnv } from '@/lib/server/cf';
import { MEDIA_FILE_RE } from '@/lib/studio/media-key';

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg' };

/** Arquivos de mídia do R2. Nome com uuid + largura: nunca muda, então cache "para sempre". */
export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const file = (await params).key.join('/');
  if (!MEDIA_FILE_RE.test(file)) return new Response(null, { status: 404 });
  const bucket = cfEnv().MEDIA as R2Bucket | undefined;
  if (!bucket) return new Response(null, { status: 404 });
  const etagIn = req.headers.get('if-none-match');
  const obj = await bucket.get(file, etagIn ? { onlyIf: { etagDoesNotMatch: etagIn.replace(/^W\/|"/g, '') } } : undefined);
  if (!obj) return new Response(null, { status: 404 });
  const headers = new Headers({
    'Content-Type': TYPES[file.slice(file.lastIndexOf('.') + 1)],
    'Cache-Control': 'public, max-age=31536000, immutable',
    ETag: obj.httpEtag,
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  if (!('body' in obj) || !obj.body) return new Response(null, { status: 304, headers });
  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { headers });
}
