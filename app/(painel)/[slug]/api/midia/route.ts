import { NextResponse } from 'next/server';
import { cfEnv, sameOrigin } from '@/lib/server/cf';
import { teamMember } from '@/lib/painel/guard';
import { MEDIA_TYPES, mediaUrl } from '@/lib/studio/media-key';
import type { MediaPick } from '@/lib/studio/media-types';
import { toneFromColor } from '@/lib/color';
import { VIDEO_KEY_RE, VIDEO_MAX, type VideoUpload } from '@/lib/studio/video-upload';

const MAX_FILE = 4 * 1024 * 1024;
/** original guardado para recortar de novo (até 2400 px no lado maior) */
const MAX_ORIG = 8 * 1024 * 1024;
const RECT_RE = /^\d{1,5}(\.\d{1,2})?(,\d{1,5}(\.\d{1,2})?){3}$/;
const THUMB_RE = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]{1,6000}$/;
const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

/** Arquivo principal (GIF, vídeo, áudio) junto com a capa/poster: limite e tipos aceitos. */
const RICH = {
  gif: { max: 10 * 1024 * 1024, slot: 'anim' },
  video: { max: VIDEO_MAX, slot: 'video' },
  audio: { max: 15 * 1024 * 1024, slot: 'audio' },
} as const;
type RichKind = keyof typeof RICH;
const ascii = (b: Uint8Array, a: number, z: number) => String.fromCharCode(...b.slice(a, z));
/** Formato pelo conteúdo do arquivo (não pelo nome nem pelo tipo informado pelo navegador). */
function richExt(kind: RichKind, b: Uint8Array): string | null {
  if (b.length < 16) return null;
  const ftyp = ascii(b, 4, 8) === 'ftyp';
  if (kind === 'gif') return ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a' ? 'gif' : null;
  if (kind === 'video') return ftyp ? 'mp4' : b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 ? 'webm' : null;
  if (ascii(b, 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3';
  if (ascii(b, 0, 4) === 'OggS') return 'ogg';
  return ftyp ? 'm4a' : null;
}

const isWebp = (b: Uint8Array) => b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP';
const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/**
 * Upload do recorte feito no navegador. Só chegam as versões já recortadas e redimensionadas
 * (o original nunca sai do computador de quem envia). Grava no R2 e cria a linha em `media`.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  if (!sameOrigin(req)) return NextResponse.json({ error: 'origem' }, { status: 403 });
  const t = await teamMember(k);
  if (!t) return new NextResponse(null, { status: 404 });
  const bucket = cfEnv().MEDIA as R2Bucket | undefined;
  if (!bucket) return NextResponse.json({ error: 'Armazenamento de mídia indisponível.' }, { status: 503 });

  let form: FormData;
  try { form = await req.formData(); } catch { return NextResponse.json({ error: 'Envio inválido.' }, { status: 400 }); }
  let meta: { width?: unknown; height?: unknown; color?: unknown; thumb?: unknown; alt?: unknown; credit?: unknown; kind?: unknown; upload?: unknown; youtube?: unknown; rect?: unknown };
  try { meta = JSON.parse(String(form.get('meta') || '{}')); } catch { return NextResponse.json({ error: 'Envio inválido.' }, { status: 400 }); }

  const width = Number(meta.width), height = Number(meta.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > 4000 || height > 8000) {
    return NextResponse.json({ error: 'Tamanho inválido.' }, { status: 400 });
  }
  const color = typeof meta.color === 'string' && HEX_RE.test(meta.color) ? meta.color.toUpperCase() : null;
  const thumb = typeof meta.thumb === 'string' && THUMB_RE.test(meta.thumb) ? meta.thumb : null;
  const alt = typeof meta.alt === 'string' ? meta.alt.trim().slice(0, 300) : '';
  const credit = typeof meta.credit === 'string' ? meta.credit.trim().slice(0, 120) || null : null;

  // YouTube: só a miniatura (recortada no navegador) vai para o R2; o vídeo fica no YouTube
  const youtube = meta.kind === 'youtube' && typeof meta.youtube === 'string' && /^[A-Za-z0-9_-]{11}$/.test(meta.youtube) ? meta.youtube : null;
  if (meta.kind === 'youtube' && !youtube) return NextResponse.json({ error: 'Link do YouTube inválido.' }, { status: 400 });
  const kind: 'photo' | RichKind = meta.kind === 'gif' || meta.kind === 'video' || meta.kind === 'audio' ? meta.kind : youtube ? 'video' : 'photo';
  let main: { ext: string; bytes: Uint8Array } | null = null;
  // vídeo: já subiu em partes para o R2 (api/midia/envio); aqui só fecha o envio
  let video: (VideoUpload & { id: string; ext: string }) | null = null;
  if (youtube) {
    // nada além das imagens
  } else if (kind === 'video') {
    const u = meta.upload as Partial<VideoUpload> | undefined;
    const m = u && typeof u.key === 'string' ? VIDEO_KEY_RE.exec(u.key) : null;
    const parts = Array.isArray(u?.parts) ? u.parts.filter((x) => Number.isInteger(x?.partNumber) && typeof x?.etag === 'string') : [];
    if (!m || typeof u?.uploadId !== 'string' || !parts.length) return NextResponse.json({ error: 'Envio do vídeo incompleto.' }, { status: 400 });
    video = { key: u.key!, uploadId: u.uploadId, parts: parts.map((x) => ({ partNumber: x.partNumber, etag: x.etag })), id: m[1], ext: m[2] };
  } else if (kind !== 'photo') {
    const f = form.get('main');
    if (!f || typeof f === 'string') return NextResponse.json({ error: 'Arquivo ausente.' }, { status: 400 });
    if (f.size > RICH[kind].max) return NextResponse.json({ error: `Arquivo acima de ${RICH[kind].max / 1024 / 1024} MB.` }, { status: 400 });
    const bytes = new Uint8Array(await f.arrayBuffer());
    const ext = richExt(kind, bytes);
    if (!ext) return NextResponse.json({ error: 'Formato não aceito.' }, { status: 400 });
    main = { ext, bytes };
  }

  const files: { w: number; ext: 'webp' | 'jpg'; bytes: Uint8Array }[] = [];
  for (const [name, v] of form.entries()) {
    const m = /^f(\d{2,4})$/.exec(name);
    if (!m || typeof v === 'string') continue;
    const w = Number(m[1]);
    if (w < 16 || w > width || v.size > MAX_FILE || files.length >= 3) return NextResponse.json({ error: 'Arquivo grande demais.' }, { status: 400 });
    const bytes = new Uint8Array(await v.arrayBuffer());
    const ext = isWebp(bytes) ? 'webp' : isJpeg(bytes) ? 'jpg' : null;
    if (!ext) return NextResponse.json({ error: 'Formato não aceito.' }, { status: 400 });
    files.push({ w, ext, bytes });
  }
  if (!files.length) return NextResponse.json({ error: 'Nenhum arquivo.' }, { status: 400 });

  // foto: o original (reduzido no navegador) + a área recortada, para "Recortar de novo"
  let orig: { ext: 'webp' | 'jpg'; bytes: Uint8Array } | null = null;
  const of = kind === 'photo' || kind === 'audio' ? form.get('orig') : null;
  if (of && typeof of !== 'string' && of.size <= MAX_ORIG) {
    const bytes = new Uint8Array(await of.arrayBuffer());
    const ext = isWebp(bytes) ? 'webp' : isJpeg(bytes) ? 'jpg' : null;
    if (ext) orig = { ext, bytes };
  }
  const rect = orig && typeof meta.rect === 'string' && RECT_RE.test(meta.rect) ? meta.rect : null;
  files.sort((a, b) => a.w - b.w);
  if (files[files.length - 1].w !== width) return NextResponse.json({ error: 'Tamanho inválido.' }, { status: 400 });

  const id = video ? video.id : crypto.randomUUID();
  const d = new Date();
  const base = video ? video.key.replace(/-video\.(mp4|webm)$/, '') : `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${id}`;
  let videoBytes = 0;
  const put: string[] = [];
  try {
    for (const f of files) {
      const key = `${base}-${f.w}.${f.ext}`;
      await bucket.put(key, f.bytes, { httpMetadata: { contentType: f.ext === 'webp' ? 'image/webp' : 'image/jpeg' } });
      put.push(key);
    }
    const largest = put[put.length - 1];
    const webps = files.map((f, i) => (f.ext === 'webp' ? `${mediaUrl(put[i])} ${f.w}w` : null)).filter(Boolean);
    const variants: Record<string, string> = { src: mediaUrl(largest) };
    if (webps.length > 1) variants.webp = webps.join(', ');
    if (youtube) { variants.youtube = youtube; variants.poster = variants.src; }
    if (orig) {
      const key = `${base}-orig.${orig.ext}`;
      await bucket.put(key, orig.bytes, { httpMetadata: { contentType: orig.ext === 'webp' ? 'image/webp' : 'image/jpeg' } });
      put.push(key);
      variants.orig = mediaUrl(key);
      if (rect) variants.rect = rect;
    }
    if (video) {
      const obj = await bucket.resumeMultipartUpload(video.key, video.uploadId).complete(video.parts);
      put.push(video.key);
      if (obj.size > VIDEO_MAX) throw new Error('vídeo acima do limite');
      videoBytes = obj.size;
      variants.video = mediaUrl(video.key);
      variants.poster = variants.src;
    }
    if (main && kind !== 'photo') {
      const key = `${base}-${RICH[kind].slot}.${main.ext}`;
      await bucket.put(key, main.bytes, { httpMetadata: { contentType: MEDIA_TYPES[main.ext] } });
      put.push(key);
      const url = mediaUrl(key);
      // GIF: a imagem é o próprio GIF (a capa fica de pôster); vídeo: pôster = capa; áudio: capa + arquivo
      if (kind === 'gif') { variants.poster = variants.src; variants.src = url; delete variants.webp; }
      if (kind === 'video') { variants.video = url; variants.poster = variants.src; }
      if (kind === 'audio') variants.audio = url;
    }
    variants.files = put.join(',');
    const bytes = files.reduce((a, f) => a + f.bytes.length, 0) + (main?.bytes.length || 0) + (orig?.bytes.length || 0) + videoBytes;
    const textColor = color ? toneFromColor(color).fg : null;
    const { error } = await t.sb.from('media').insert({
      id, kind, r2_key: base, variants, width, height, dominant_color: color, text_color: textColor,
      thumb, alt, credit, bytes, created_by: t.member.id,
    });
    if (error) throw new Error(error.message);
    const pick: MediaPick = {
      $media: id, kind, src: variants.src, webp: variants.webp, video: variants.video, poster: variants.poster, audio: variants.audio, youtube: variants.youtube, orig: variants.orig, rect: variants.rect, w: width, h: height,
      color: color || undefined, thumb: thumb || undefined, alt, credit: credit || undefined,
    };
    return NextResponse.json(pick);
  } catch (e) {
    console.error('upload mídia', e instanceof Error ? e.message : e);
    if (put.length) await bucket.delete(put).catch(() => {});
    if (video && !put.includes(video.key)) await bucket.resumeMultipartUpload(video.key, video.uploadId).abort().catch(() => {});
    return NextResponse.json({ error: 'Não foi possível salvar a mídia.' }, { status: 500 });
  }
}
