import { NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/server/cf';
import { teamMember } from '@/lib/painel/guard';

const MAX = 40 * 1024 * 1024;
const PAGE_MAX = 768 * 1024;
const UA = 'Mozilla/5.0 (compatible; POPTimeStudio/1.0; +https://poptime.ayrtondanielcontato.workers.dev)';

/** Endereços que não são da internet pública (rede local, loopback, metadados de nuvem). */
function blockedHost(h: string) {
  const host = h.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)) return true;
  return host.includes(':'); // IPv6 literal: não precisa para imagens da web
}

/** Tipo pelo conteúdo (não pelo cabeçalho nem pela extensão). */
function sniff(b: Uint8Array): string | null {
  const a = (i: number, j: number) => String.fromCharCode(...b.slice(i, j));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && a(1, 4) === 'PNG') return 'image/png';
  if (a(0, 4) === 'RIFF' && a(8, 12) === 'WEBP') return 'image/webp';
  if (a(0, 6) === 'GIF87a' || a(0, 6) === 'GIF89a') return 'image/gif';
  if (a(4, 8) === 'ftyp' && /avif|avis/.test(a(8, 12))) return 'image/avif';
  return null;
}

async function readCapped(r: Response, max: number): Promise<Uint8Array | null> {
  const len = Number(r.headers.get('content-length') || 0);
  if (len > max) return null;
  const reader = r.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) { await reader.cancel().catch(() => {}); return null; }
    chunks.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** Imagem principal de uma página (og:image / twitter:image), para quando colam o link da matéria. */
function pageImage(html: string, base: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const prop = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (prop !== 'og:image' && prop !== 'og:image:url' && prop !== 'og:image:secure_url' && prop !== 'twitter:image') continue;
    const c = /content\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (c) { try { return new URL(decode(c), base).toString(); } catch { /* segue */ } }
  }
  return null;
}

function check(u: string): URL | null {
  try {
    const url = new URL(u);
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || blockedHost(url.hostname) || url.username || url.password) return null;
    return url;
  } catch { return null; }
}

async function get(url: URL, accept: string) {
  return fetch(url.toString(), { headers: { 'user-agent': UA, accept }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
}

/**
 * Imagem colada por link (o navegador não lê os pixels de outros sites por causa do CORS).
 * Aceita o link direto da imagem ou o de uma página (pega a imagem de compartilhamento dela).
 * Devolve os bytes; o Studio recorta, tira a cor e envia para o R2 como qualquer foto.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  if (!sameOrigin(req)) return NextResponse.json({ error: 'origem' }, { status: 403 });
  const t = await teamMember(k);
  if (!t) return new NextResponse(null, { status: 404 });
  let url = check(new URL(req.url).searchParams.get('u') || '');
  if (!url) return NextResponse.json({ error: 'Link inválido. Cole um endereço que comece com https://' }, { status: 400 });

  try {
    let r = await get(url, 'image/avif,image/webp,image/png,image/jpeg,image/gif,text/html;q=0.8,*/*;q=0.5');
    if (!r.ok) return NextResponse.json({ error: `O site respondeu com erro (${r.status}). Tente o link direto da imagem.` }, { status: 422 });
    if (/text\/html|application\/xhtml/i.test(r.headers.get('content-type') || '')) {
      const html = await readCapped(r, PAGE_MAX).catch(() => null);
      const found = html ? pageImage(new TextDecoder().decode(html), r.url || url.toString()) : null;
      const next = found ? check(found) : null;
      if (!next) return NextResponse.json({ error: 'Esse link é de uma página sem imagem de destaque. Abra a imagem e copie o endereço dela.' }, { status: 422 });
      url = next;
      r = await get(url, 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5');
      if (!r.ok) return NextResponse.json({ error: `Não foi possível baixar a imagem (${r.status}).` }, { status: 422 });
    }
    const bytes = await readCapped(r, MAX);
    if (!bytes) return NextResponse.json({ error: 'Imagem acima de 40 MB.' }, { status: 413 });
    const type = sniff(bytes);
    if (!type) return NextResponse.json({ error: 'O link não é de uma imagem JPG, PNG, WebP, AVIF ou GIF.' }, { status: 415 });
    const host = new URL(r.url || url.toString()).hostname.replace(/^www\./, '');
    return new NextResponse(bytes as Uint8Array<ArrayBuffer>, {
      headers: { 'content-type': type, 'cache-control': 'no-store', 'x-src-host': encodeURIComponent(host), 'x-content-type-options': 'nosniff' },
    });
  } catch (e) {
    const timeout = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return NextResponse.json({ error: timeout ? 'O site demorou demais para responder.' : 'Não foi possível acessar esse link.' }, { status: 502 });
  }
}
