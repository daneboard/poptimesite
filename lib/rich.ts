/**
 * Texto rico do Studio (editor Tiptap), guardado como o JSON do Tiptap num subconjunto fixo:
 * parágrafo, intertítulo (h2/h3), listas com marcadores e numeradas, quebra de linha;
 * negrito, itálico, sublinhado, tachado, marca-texto e link. Tudo fora disso é descartado
 * ao gravar (cleanRich) e ignorado ao exibir (RichText). O campo `text` ao lado guarda o
 * mesmo conteúdo em texto puro (busca, SEO, tempo de leitura e conteúdos antigos).
 */

export type RichMarkType = 'bold' | 'italic' | 'underline' | 'strike' | 'highlight' | 'link';
export interface RichMark { type: RichMarkType; attrs?: { href: string } }
export type RichBlockType = 'paragraph' | 'heading' | 'bulletList' | 'orderedList' | 'listItem';
export interface RichNode {
  type: 'doc' | RichBlockType | 'text' | 'hardBreak';
  attrs?: { level?: 2 | 3; start?: number };
  content?: RichNode[];
  text?: string;
  marks?: RichMark[];
}

const MARKS = new Set<RichMarkType>(['bold', 'italic', 'underline', 'strike', 'highlight', 'link']);
const MAX_TEXT = 30000;
const MAX_NODES = 3000;

/** Link aceito: http(s) ou caminho do próprio site. */
export function safeHref(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const h = v.trim();
  if (h.length > 500) return null;
  if (/^\/(?!\/)/.test(h)) return h;
  try {
    const u = new URL(h);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch { return null; }
}

/** Valida e reduz o JSON do editor ao subconjunto aceito. `null` = vazio ou inválido. */
export function cleanRich(v: unknown): RichNode | null {
  let nodes = 0, chars = 0;
  const marks = (m: unknown): RichMark[] | undefined => {
    if (!Array.isArray(m)) return undefined;
    const out: RichMark[] = [];
    for (const x of m.slice(0, 6)) {
      const t = (x as RichMark)?.type;
      if (!MARKS.has(t) || out.some((o) => o.type === t)) continue;
      if (t === 'link') {
        const href = safeHref((x as RichMark).attrs?.href);
        if (href) out.push({ type: 'link', attrs: { href } });
      } else out.push({ type: t });
    }
    return out.length ? out : undefined;
  };
  const inline = (c: unknown): RichNode[] => {
    const out: RichNode[] = [];
    if (!Array.isArray(c)) return out;
    for (const x of c) {
      if (++nodes > MAX_NODES) break;
      const n = x as RichNode;
      if (n?.type === 'hardBreak') { out.push({ type: 'hardBreak' }); continue; }
      if (n?.type !== 'text' || typeof n.text !== 'string' || !n.text) continue;
      const text = n.text.slice(0, Math.max(0, MAX_TEXT - chars));
      if (!text) break;
      chars += text.length;
      const mk = marks(n.marks);
      out.push(mk ? { type: 'text', text, marks: mk } : { type: 'text', text });
    }
    return out;
  };
  const blocks = (c: unknown, depth: number): RichNode[] => {
    const out: RichNode[] = [];
    if (!Array.isArray(c) || depth > 4) return out;
    for (const x of c) {
      if (++nodes > MAX_NODES) break;
      const n = x as RichNode;
      switch (n?.type) {
        case 'paragraph': out.push({ type: 'paragraph', content: inline(n.content) }); break;
        case 'heading': {
          const content = inline(n.content);
          if (content.length) out.push({ type: 'heading', attrs: { level: n.attrs?.level === 3 ? 3 : 2 }, content });
          break;
        }
        case 'bulletList':
        case 'orderedList': {
          const items: RichNode[] = [];
          for (const it of Array.isArray(n.content) ? n.content : []) {
            if ((it as RichNode)?.type !== 'listItem') continue;
            const content = blocks((it as RichNode).content, depth + 1).filter((b) => b.type !== 'heading');
            if (content.length) items.push({ type: 'listItem', content });
          }
          if (!items.length) break;
          const start = Math.round(Number(n.attrs?.start));
          out.push(n.type === 'orderedList' && start > 1 && start < 10000
            ? { type: 'orderedList', attrs: { start }, content: items }
            : { type: n.type, content: items });
          break;
        }
      }
    }
    return out;
  };
  if (!v || typeof v !== 'object' || (v as RichNode).type !== 'doc') return null;
  const content = blocks((v as RichNode).content, 0);
  // parágrafos vazios no fim não contam
  while (content.length && content[content.length - 1].type === 'paragraph' && !content[content.length - 1].content?.length) content.pop();
  return content.length ? { type: 'doc', content } : null;
}

/** Texto puro: blocos separados por linha em branco, itens de lista em "- " (um por linha). */
export function richToText(doc: RichNode | null | undefined): string {
  if (!doc?.content) return '';
  const inline = (c?: RichNode[]) => (c || []).map((n) => (n.type === 'hardBreak' ? '\n' : n.text || '')).join('');
  const block = (n: RichNode, indent: string): string => {
    if (n.type === 'paragraph' || n.type === 'heading') return indent + inline(n.content);
    if (n.type !== 'bulletList' && n.type !== 'orderedList') return '';
    return (n.content || []).map((it, i) => {
      const inner = (it.content || []).map((b) => block(b, indent + '   ')).filter((x) => x.trim());
      if (!inner.length) return '';
      inner[0] = indent + (n.type === 'orderedList' ? `${(n.attrs?.start || 1) + i}. ` : '- ') + inner[0].trimStart();
      return inner.join('\n');
    }).filter(Boolean).join('\n');
  };
  return doc.content.map((b) => block(b, '')).filter((x) => x.trim()).join('\n\n').trim();
}

/** Texto antigo (sem formatação) → documento do editor: linha em branco separa parágrafos. */
export function textToRich(text: string): RichNode {
  const paras = (text || '').replace(/\r/g, '').split(/\n{2,}/);
  return {
    type: 'doc',
    content: paras.map((p) => {
      const parts = p.split('\n');
      const content: RichNode[] = [];
      parts.forEach((t, i) => {
        if (i) content.push({ type: 'hardBreak' });
        if (t) content.push({ type: 'text', text: t });
      });
      return { type: 'paragraph', content };
    }),
  };
}
