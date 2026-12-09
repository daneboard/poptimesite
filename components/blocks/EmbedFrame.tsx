'use client';
import { useEffect, useRef, useState } from 'react';
import type { Embed } from '@/lib/content/types';
import { parseEmbed } from '@/lib/embed';
import { useStore } from '@/lib/client/store';

/** Altura que a rede avisa por postMessage (X e Instagram), para o post caber sem barra de rolagem. */
function heightFrom(data: unknown): number | null {
  let d = data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return null; } }
  if (!d || typeof d !== 'object') return null;
  const o = d as Record<string, unknown>;
  const tw = o['twttr.embed'] as { method?: string; params?: { height?: number }[] } | undefined;
  if (tw?.method === 'twttr.private.resize' && typeof tw.params?.[0]?.height === 'number') return tw.params[0].height;
  if (o.type === 'MEASURE' && typeof (o.details as { height?: unknown })?.height === 'number') return (o.details as { height: number }).height;
  return null;
}

/**
 * Post de rede social (X, Instagram, TikTok, Threads, Spotify, YouTube…) por link, no iframe
 * oficial. Com consentimento total carrega sozinho perto da tela; sem, mostra um aviso e só
 * carrega no toque (o iframe da rede pode usar cookies dela).
 */
export function EmbedFrame({ embed, preview }: { embed: Embed; preview?: boolean }) {
  const info = parseEmbed(embed.url);
  const consent = useStore((s) => s.consent);
  const [asked, setAsked] = useState(false);
  const [near, setNear] = useState(false);
  const [h, setH] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const load = asked || (consent === 'all' && near);

  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!load) return;
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const n = heightFrom(e.data);
      if (n && n > 60) setH(Math.min(1600, Math.ceil(n)));
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [load]);

  if (!info) {
    return preview ? <div className="emb emb-ph" role="note">Cole o link de um post (X, Instagram, TikTok, Threads, Spotify, YouTube…)</div> : null;
  }
  // antes de carregar, o aviso tem altura fixa (não reserva os 700px de um post do Instagram)
  const size = info.ratio ? { aspectRatio: info.ratio } : { height: load ? h || info.height : 210 };
  return (
    <figure className="emb" style={{ maxWidth: info.maxWidth }}>
      <div ref={box} className={`emb-box${load ? ' on' : ''}`} style={size}>
        {load ? (
          <iframe
            ref={frame}
            src={info.src}
            title={`Post do ${info.name}`}
            loading="lazy"
            allow="autoplay; encrypted-media; picture-in-picture; clipboard-write; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
          />
        ) : (
          <div className="emb-gate">
            <b>{info.name}</b>
            <span>Conteúdo de terceiros: ao carregar, o {info.name} pode usar cookies dele.</span>
            <button type="button" className="btn" onClick={(e) => { e.stopPropagation(); setAsked(true); }}>Carregar post</button>
            <a href={info.href} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => e.stopPropagation()}>Abrir no {info.name} ↗</a>
          </div>
        )}
      </div>
      {embed.caption ? <figcaption>{embed.caption}</figcaption> : null}
    </figure>
  );
}
