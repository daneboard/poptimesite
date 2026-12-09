import { NextResponse } from 'next/server';
import { sameOrigin } from '@/lib/server/cf';
import { teamMember } from '@/lib/painel/guard';

const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const MAX = 3 * 1024 * 1024;

/**
 * Miniatura de um vídeo do YouTube para o Studio (o navegador não lê os pixels de i.ytimg.com
 * por causa do CORS). Devolve a maior imagem disponível; o navegador recorta, tira a cor e
 * envia para o R2 como qualquer foto. Título e canal vêm no cabeçalho (sugestão de texto alternativo).
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  if (!sameOrigin(req)) return NextResponse.json({ error: 'origem' }, { status: 403 });
  const t = await teamMember(k);
  if (!t) return new NextResponse(null, { status: 404 });
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!ID_RE.test(id)) return NextResponse.json({ error: 'Link do YouTube inválido.' }, { status: 400 });

  // oEmbed: confirma que o vídeo existe e permite incorporar (401 = dono desligou a incorporação)
  let title = '', author = '';
  try {
    const o = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { signal: AbortSignal.timeout(6000) });
    if (o.status === 404 || o.status === 400) return NextResponse.json({ error: 'Vídeo não encontrado (privado ou removido).' }, { status: 404 });
    if (o.status === 401 || o.status === 403) return NextResponse.json({ error: 'O dono deste vídeo não permite que ele seja incorporado em outros sites.' }, { status: 422 });
    if (o.ok) {
      const j = (await o.json()) as { title?: unknown; author_name?: unknown };
      title = typeof j.title === 'string' ? j.title.slice(0, 200) : '';
      author = typeof j.author_name === 'string' ? j.author_name.slice(0, 100) : '';
    }
  } catch { /* sem oEmbed: segue com a miniatura */ }

  for (const name of ['maxresdefault', 'sddefault', 'hqdefault']) {
    try {
      const r = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) continue;
      const b = new Uint8Array(await r.arrayBuffer());
      // o YouTube devolve um cinza de 120×90 quando não há a versão grande
      if (b.length < 3000 || b.length > MAX || b[0] !== 0xff || b[1] !== 0xd8) continue;
      return new NextResponse(b, {
        headers: {
          'content-type': 'image/jpeg', 'cache-control': 'no-store',
          'x-yt-title': encodeURIComponent(title), 'x-yt-author': encodeURIComponent(author),
          // sd/hq vêm em 4:3 com faixas pretas em cima e embaixo
          'x-yt-letterbox': name === 'maxresdefault' ? '0' : '1',
        },
      });
    } catch { /* tenta a próxima */ }
  }
  return NextResponse.json({ error: 'Não foi possível buscar a imagem do vídeo.' }, { status: 502 });
}
