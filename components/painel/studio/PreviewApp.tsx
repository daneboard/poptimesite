'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FeedCtx, Slot, type FeedCtxValue } from '@/components/app/context';
import { ArticleOverlay } from '@/components/app/ArticleOverlay';
import { Block } from '@/components/blocks/Cards';
import { ArticleBody } from '@/components/article/ArticleBody';
import { stageColors, type Tone } from '@/lib/color';
import type { ContentCard, MateriaCard } from '@/lib/content/types';

// Na prévia nada vai para o servidor: votos, resultados e eventos de anúncio respondem vazio.
if (typeof window !== 'undefined' && !(window as { __pv?: boolean }).__pv) {
  (window as { __pv?: boolean }).__pv = true;
  const f = window.fetch.bind(window);
  window.fetch = (i: RequestInfo | URL, init?: RequestInit) => {
    const u = typeof i === 'string' ? i : i instanceof URL ? i.href : i.url;
    if (/\/api\/(vote|results|ad-event)/.test(u)) return Promise.resolve(new Response('{}', { headers: { 'content-type': 'application/json' } }));
    return f(i, init);
  };
}

const LOGO = '/logo-poptime-branco.png';
const PILLS = ['Para você', 'Em alta', 'Música', 'Realities', 'Cinema'];
const HOUSE = (label: string) => ({ id: 'previa-' + label, kind: 'house' as const, label });

export interface PreviewMsg { type: 'poptime-preview'; card: ContentCard; mode: 'card' | 'full'; page?: number }

/** Um card do app, como no feed do celular, atualizado a cada mudança no Studio. */
export function PreviewApp() {
  const [card, setCard] = useState<ContentCard | null>(null);
  const [mode, setMode] = useState<'card' | 'full'>('card');
  const [guideTone, setGuideToneState] = useState<Tone | null>(null);
  const [msg, setMsg] = useState('');
  const [page, setPage] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const d = e.data as PreviewMsg;
      if (d?.type !== 'poptime-preview') return;
      setCard(d.card); setMode(d.mode); setPage(d.page || 0);
    };
    window.addEventListener('message', on);
    window.parent.postMessage({ type: 'poptime-preview-ready' }, window.location.origin);
    return () => window.removeEventListener('message', on);
  }, []);

  // o Studio diz qual tela do guide está sendo editada: o carrossel vai até ela
  const kind = card?.format;
  useEffect(() => {
    if (kind !== 'guide') return;
    const t = setTimeout(() => {
      const el = root.current?.querySelector<HTMLElement>('.pager');
      if (el) el.scrollTo({ left: page * el.clientWidth, behavior: 'smooth' });
    }, 60);
    return () => clearTimeout(t);
  }, [page, kind]);

  const say = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(''), 1800); }, []);
  const ctx: FeedCtxValue = useMemo(() => ({
    visible: new Set(card ? [card.id] : []), peekId: null,
    openArticle: () => { setMode('full'); window.parent.postMessage({ type: 'poptime-preview-mode', mode: 'full' }, window.location.origin); },
    share: () => say('Compartilhar (prévia)'), toast: say,
    setGuideTone: (_id: string, t: Tone) => setGuideToneState((g) => (g && g.bg === t.bg ? g : t)),
    bumpIdle: () => {},
  }), [card, say]);

  if (!card) return <div className="pt stage" style={{ background: '#0B0B0B' }} />;
  const tone = card.format === 'guide' ? guideTone || card.pages[0]?.tone || card.tone : card.tone;
  const c = stageColors(tone, 30);
  const bandTop = `linear-gradient(to bottom, ${c.fadeA} 0%, ${c.fadeB} 45%, ${c.fadeC} 100%)`;
  const bandBottom = `linear-gradient(to top, ${c.fadeA} 0%, ${c.fadeB} 62%, ${c.fadeC} 100%)`;

  return (
    <FeedCtx.Provider value={ctx}>
      <div ref={root} className="pt stage" style={{ backgroundColor: c.bgBase } as CSSProperties}>
        <div className="glow" aria-hidden="true" style={{ backgroundColor: c.bgGlow }} />
        <div className="topdark" aria-hidden="true" />
        <div className="dwrap">
          <div className="app">
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 62, zIndex: 3, pointerEvents: 'none', background: bandTop }} />
            <header style={{ height: 56, position: 'absolute', left: 0, right: 0, top: 0, zIndex: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={LOGO} alt="poptime" width={95} height={26} style={{ height: 26, width: 'auto', display: 'block' }} />
            </header>
            <main className="sb" style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', paddingTop: 56, overflowY: 'auto', zIndex: 1 }}>
              <Slot id={card.id}><Block it={card} priority /></Slot>
            </main>
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 118, zIndex: 14, pointerEvents: 'none', background: bandBottom }} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 12, zIndex: 15, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="sb" style={{ height: 34, display: 'flex', gap: 6, overflow: 'hidden', padding: '0 14px' }}>
                {PILLS.map((p, i) => <span key={p} className={'pill' + (i === 0 ? ' on' : '')} style={{ display: 'flex', alignItems: 'center' }}>{p}</span>)}
              </div>
              <div style={{ margin: '0 14px', height: 44, borderRadius: 22, background: 'rgba(255,255,255,.88)', color: '#8A8590', fontSize: 14, display: 'flex', alignItems: 'center', padding: '0 14px' }}>Buscar artista, assunto, BBB…</div>
            </div>
            {mode === 'full' && card.format === 'materia' && (
              <ArticleOverlay tone={card.tone} closing={false} onShare={() => say('Compartilhar (prévia)')}
                onClose={() => { setMode('card'); window.parent.postMessage({ type: 'poptime-preview-mode', mode: 'card' }, window.location.origin); }}>
                <ArticleBody it={card as MateriaCard} ads={{ mid: HOUSE('Anúncio no meio da matéria'), end: HOUSE('Anúncio de fim de matéria') }} />
              </ArticleOverlay>
            )}
            {msg && <div role="status" className="toastin" style={{ position: 'absolute', left: 14, right: 14, bottom: 120, zIndex: 40, background: '#FFFFFF', color: '#121014', borderRadius: 14, padding: '12px 14px', fontSize: 13, fontWeight: 600 }}>{msg}</div>}
          </div>
        </div>
      </div>
    </FeedCtx.Provider>
  );
}
