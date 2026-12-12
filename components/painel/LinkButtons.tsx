'use client';
import { useState } from 'react';

/** Endereço público do conteúdo (o site e o painel ficam no mesmo domínio). */
export function publicUrl(slug: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');
  return `${base}/${slug}`;
}

const LINK = <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />;
const OPEN = <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />;
const OK = <path d="M5 12l5 5 9-10" />;
const ic = (p: React.ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p}</svg>
);

/** "Copiar link" e "Ver no site" de um conteúdo publicado. `compact` = só ícones (tabela). */
export function LinkButtons({ slug, compact, className = 'btn soft' }: { slug: string; compact?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);
  const url = publicUrl(slug);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); } catch {
      const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const st = compact ? { height: 32, width: 32, padding: 0 } : { height: 40 };
  return (
    <>
      <button type="button" className={className} style={st} onClick={copy} title={copied ? 'Link copiado' : 'Copiar link da notícia'} aria-label={copied ? 'Link copiado' : 'Copiar link da notícia'}>
        {ic(copied ? OK : LINK)}{!compact && (copied ? 'Copiado' : 'Copiar link')}
      </button>
      <a className={className} style={st} href={url} target="_blank" rel="noopener" title="Ver a notícia no site" aria-label="Ver a notícia no site">
        {ic(OPEN)}{!compact && 'Ver no site'}
      </a>
    </>
  );
}
