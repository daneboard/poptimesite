import type { CSSProperties, ReactNode } from 'react';
import { safeHref, type RichMark, type RichNode } from '@/lib/rich';

/**
 * Exibe o texto rico do Studio (ver lib/rich.ts). Só desenha o subconjunto aceito; o resto
 * é ignorado. Sem `rich`, mostra o texto puro (conteúdos antigos) num parágrafo.
 */
export function RichText({ rich, text, className, style }: { rich?: RichNode | null; text?: string; className?: string; style?: CSSProperties }) {
  if (!rich?.content?.length) return <p className={className} style={style}>{text}</p>;
  return <div className={((className || '') + ' rich').trim()} style={style}>{blocks(rich.content)}</div>;
}

function blocks(nodes: RichNode[]): ReactNode[] {
  return nodes.map((n, i) => {
    switch (n.type) {
      case 'paragraph': return <p key={i}>{inline(n.content)}</p>;
      case 'heading': return n.attrs?.level === 3 ? <h3 key={i}>{inline(n.content)}</h3> : <h2 key={i}>{inline(n.content)}</h2>;
      case 'bulletList': return <ul key={i}>{items(n.content)}</ul>;
      case 'orderedList': return <ol key={i} start={n.attrs?.start && n.attrs.start > 1 ? n.attrs.start : undefined}>{items(n.content)}</ol>;
      default: return null;
    }
  });
}

const items = (c?: RichNode[]) => (c || []).filter((x) => x.type === 'listItem').map((x, i) => <li key={i}>{blocks(x.content || [])}</li>);

function inline(nodes?: RichNode[]): ReactNode[] {
  return (nodes || []).map((n, i) => {
    if (n.type === 'hardBreak') return <br key={i} />;
    if (n.type !== 'text' || !n.text) return null;
    return <Marked key={i} marks={n.marks || []}>{n.text}</Marked>;
  });
}

function Marked({ marks, children }: { marks: RichMark[]; children: ReactNode }) {
  let out: ReactNode = children;
  for (const m of marks) {
    switch (m.type) {
      case 'bold': out = <strong>{out}</strong>; break;
      case 'italic': out = <em>{out}</em>; break;
      case 'underline': out = <u>{out}</u>; break;
      case 'strike': out = <s>{out}</s>; break;
      case 'highlight': out = <mark>{out}</mark>; break;
      case 'link': {
        const href = safeHref(m.attrs?.href);
        if (href) out = <a href={href} {...(href.startsWith('/') ? {} : { target: '_blank', rel: 'noopener nofollow' })}>{out}</a>;
        break;
      }
    }
  }
  return <>{out}</>;
}
