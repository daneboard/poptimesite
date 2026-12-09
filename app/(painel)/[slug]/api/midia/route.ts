import { NextResponse } from 'next/server';
import { cfEnv, sameOrigin } from '@/lib/server/cf';
import { teamMember } from '@/lib/painel/guard';
import { mediaUrl } from '@/lib/studio/media-key';
import type { MediaPick } from '@/lib/studio/media-types';
import { toneFromColor } from '@/lib/color';

const MAX_FILE = 4 * 1024 * 1024;
const THUMB_RE = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]{1,6000}$/;
const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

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
  let meta: { width?: unknown; height?: unknown; color?: unknown; thumb?: unknown; alt?: unknown; credit?: unknown };
  try { meta = JSON.parse(String(form.get('meta') || '{}')); } catch { return NextResponse.json({ error: 'Envio inválido.' }, { status: 400 }); }

  const width = Number(meta.width), height = Number(meta.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > 4000 || height > 8000) {
    return NextResponse.json({ error: 'Tamanho inválido.' }, { status: 400 });
  }
  const color = typeof meta.color === 'string' && HEX_RE.test(meta.color) ? meta.color.toUpperCase() : null;
  const thumb = typeof meta.thumb === 'string' && THUMB_RE.test(meta.thumb) ? meta.thumb : null;
  const alt = typeof meta.alt === 'string' ? meta.alt.trim().slice(0, 300) : '';
  const credit = typeof meta.credit === 'string' ? meta.credit.trim().slice(0, 120) || null : null;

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
  files.sort((a, b) => a.w - b.w);
  if (files[files.length - 1].w !== width) return NextResponse.json({ error: 'Tamanho inválido.' }, { status: 400 });

  const id = crypto.randomUUID();
  const d = new Date();
  const base = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${id}`;
  const put: string[] = [];
  try {
    for (const f of files) {
      const key = `${base}-${f.w}.${f.ext}`;
      await bucket.put(key, f.bytes, { httpMetadata: { contentType: f.ext === 'webp' ? 'image/webp' : 'image/jpeg' } });
      put.push(key);
    }
    const largest = put[put.length - 1];
    const webps = files.map((f, i) => (f.ext === 'webp' ? `${mediaUrl(put[i])} ${f.w}w` : null)).filter(Boolean);
    const variants: Record<string, string> = { src: mediaUrl(largest), files: put.join(',') };
    if (webps.length > 1) variants.webp = webps.join(', ');
    const bytes = files.reduce((a, f) => a + f.bytes.length, 0);
    const textColor = color ? toneFromColor(color).fg : null;
    const { error } = await t.sb.from('media').insert({
      id, kind: 'photo', r2_key: base, variants, width, height, dominant_color: color, text_color: textColor,
      thumb, alt, credit, bytes, created_by: t.member.id,
    });
    if (error) throw new Error(error.message);
    const pick: MediaPick = {
      $media: id, kind: 'photo', src: variants.src, webp: variants.webp, w: width, h: height,
      color: color || undefined, thumb: thumb || undefined, alt, credit: credit || undefined,
    };
    return NextResponse.json(pick);
  } catch (e) {
    console.error('upload mídia', e instanceof Error ? e.message : e);
    if (put.length) await bucket.delete(put).catch(() => {});
    return NextResponse.json({ error: 'Não foi possível salvar a imagem.' }, { status: 500 });
  }
}
