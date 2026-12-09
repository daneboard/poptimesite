import { NextResponse } from 'next/server';
import { cfEnv, sameOrigin } from '@/lib/server/cf';
import { teamMember } from '@/lib/painel/guard';
import { MEDIA_TYPES } from '@/lib/studio/media-key';
import { VIDEO_KEY_RE, VIDEO_MAX, VIDEO_PART } from '@/lib/studio/video-upload';

/** Conteúdo bate com o formato declarado (MP4 = caixa "ftyp"; WebM = EBML). */
function looksLike(ext: string, b: Uint8Array) {
  if (b.length < 16) return false;
  if (ext === 'mp4') return String.fromCharCode(...b.slice(4, 8)) === 'ftyp';
  return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
}

async function guard(req: Request, params: Promise<{ slug: string }>) {
  const { slug: k } = await params;
  if (!sameOrigin(req)) return { res: NextResponse.json({ error: 'origem' }, { status: 403 }) };
  const t = await teamMember(k);
  if (!t) return { res: new NextResponse(null, { status: 404 }) };
  const bucket = cfEnv().MEDIA as R2Bucket | undefined;
  if (!bucket) return { res: NextResponse.json({ error: 'Armazenamento de mídia indisponível.' }, { status: 503 }) };
  return { bucket };
}

/** Começa o envio: { ext: 'mp4'|'webm', size } → { key, uploadId } */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const g = await guard(req, params);
  if (!g.bucket) return g.res;
  const b = (await req.json().catch(() => ({}))) as { ext?: unknown; size?: unknown };
  const ext = b.ext === 'webm' ? 'webm' : b.ext === 'mp4' ? 'mp4' : null;
  const size = Number(b.size);
  if (!ext) return NextResponse.json({ error: 'Vídeo em MP4 ou WebM.' }, { status: 400 });
  if (!Number.isFinite(size) || size <= 0 || size > VIDEO_MAX) return NextResponse.json({ error: `Vídeo acima de ${VIDEO_MAX / 1048576} MB.` }, { status: 400 });
  const d = new Date();
  const key = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}-video.${ext}`;
  const up = await g.bucket.createMultipartUpload(key, { httpMetadata: { contentType: MEDIA_TYPES[ext] } });
  return NextResponse.json({ key, uploadId: up.uploadId, partSize: VIDEO_PART });
}

/** Uma parte: corpo = bytes da parte; ?key=&upload=&part=n → { etag } */
export async function PUT(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const g = await guard(req, params);
  if (!g.bucket) return g.res;
  const u = new URL(req.url);
  const key = u.searchParams.get('key') || '', uploadId = u.searchParams.get('upload') || '';
  const part = Number(u.searchParams.get('part'));
  const m = VIDEO_KEY_RE.exec(key);
  if (!m || !uploadId || !Number.isInteger(part) || part < 1 || part > Math.ceil(VIDEO_MAX / VIDEO_PART)) return NextResponse.json({ error: 'Envio inválido.' }, { status: 400 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (!bytes.length || bytes.length > VIDEO_PART) return NextResponse.json({ error: 'Parte inválida.' }, { status: 400 });
  if (part === 1 && !looksLike(m[2], bytes)) return NextResponse.json({ error: 'Formato não aceito.' }, { status: 400 });
  try {
    const p = await g.bucket.resumeMultipartUpload(key, uploadId).uploadPart(part, bytes);
    return NextResponse.json({ partNumber: p.partNumber, etag: p.etag });
  } catch (e) {
    console.error('parte do vídeo', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: 'Falha ao enviar uma parte. Tente de novo.' }, { status: 500 });
  }
}

/** Cancela um envio pela metade. */
export async function DELETE(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const g = await guard(req, params);
  if (!g.bucket) return g.res;
  const u = new URL(req.url);
  const key = u.searchParams.get('key') || '', uploadId = u.searchParams.get('upload') || '';
  if (!VIDEO_KEY_RE.test(key) || !uploadId) return NextResponse.json({ error: 'Envio inválido.' }, { status: 400 });
  await g.bucket.resumeMultipartUpload(key, uploadId).abort().catch(() => {});
  return NextResponse.json({ ok: true });
}
