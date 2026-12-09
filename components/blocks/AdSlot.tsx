'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import type { AdCreative } from '@/lib/content/types';
import { MediaBox } from '@/components/base/Media';
import { useStore } from '@/lib/client/store';

export type Placement = 'feed' | 'guide_chapter' | 'article_mid' | 'article_end' | 'desktop_side';

function beacon(type: 'imp' | 'click', id: string, placement: Placement) {
  const body = JSON.stringify({ type, id, placement });
  if (navigator.sendBeacon) navigator.sendBeacon('/api/ad-event', new Blob([body], { type: 'application/json' }));
  else fetch('/api/ad-event', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
}

/**
 * Espaço publicitário com tamanho reservado (sem CLS). O criativo (casa, imagem, GIF,
 * vídeo ou tag de terceiros como a UOL) e a cadência vêm do admin. Tag de terceiros
 * só roda depois do consentimento, isolada num iframe sandbox.
 */
export function AdSlot({ creative, placement, style, round = true }: { creative: AdCreative; placement: Placement; style?: CSSProperties; round?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const consent = useStore((s) => s.consent);

  useEffect(() => {
    const el = ref.current;
    if (!el || creative.kind === 'house') return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && e.intersectionRatio >= 0.5) t = setTimeout(() => { beacon('imp', creative.id, placement); io.disconnect(); }, 1000);
      else clearTimeout(t);
    }, { threshold: [0, 0.5] });
    io.observe((el.style.display === 'contents' ? el.querySelector('.media') : el) || el);
    return () => { io.disconnect(); clearTimeout(t); };
  }, [creative.id, creative.kind, placement]);

  const cls = 'media' + (round ? ' round' : '');
  if (creative.kind === 'html') {
    return (
      <div ref={ref} data-picture-slot="" className={cls} style={style}>
        {consent === 'all' && creative.html && !creative.id.startsWith('previa-') ? (
          <iframe
            title={'Publicidade' + (creative.advertiser ? ' · ' + creative.advertiser : '')}
            src={'/anuncio/' + creative.id}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            loading="lazy"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        ) : null}
      </div>
    );
  }
  const box = (
    <MediaBox media={creative.media || { kind: 'photo', label: creative.label }} className={round ? 'round' : ''} style={style} badge={false} credit={false} placeholder={creative.label} />
  );
  return (
    <div ref={ref} style={{ display: 'contents' }}>
      {creative.href ? (
        <a href={creative.href} target="_blank" rel="sponsored noopener" onClick={() => beacon('click', creative.id, placement)} style={{ display: 'contents' }} aria-label={'Publicidade' + (creative.advertiser ? ': ' + creative.advertiser : '')}>
          {box}
        </a>
      ) : box}
    </div>
  );
}
