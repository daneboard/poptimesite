'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { FeedCtx, type FeedCtxValue } from './context';
import { stageColors, PRESETS, type Tone } from '@/lib/color';
import { expandQuery, matches } from '@/lib/search';
import type { AdCreative, AppSettings, PollRef, PopularItem } from '@/lib/content/types';
import { initStore, refreshVoted, setConsent, useStore } from '@/lib/client/store';
import { denyAnalytics, enableAnalytics, track } from '@/lib/client/analytics';
import { addDwell, countView } from '@/lib/client/views';
import { MediaBox } from '@/components/base/Media';
import { PollOptions } from '@/components/blocks/PollOptions';
import { AdSlot } from '@/components/blocks/AdSlot';
import { ArticleOverlay } from './ArticleOverlay';
import { PillIcon } from '@/components/base/PillIcon';
import { onFeedWheel } from '@/lib/client/wheel';

export interface SlotMeta {
  id: string;
  slug?: string;
  /** título (pageview do conteúdo) */
  title?: string;
  format: string;
  cats: string[];
  /** texto pesquisável (palavras-chave + título) */
  text: string;
  tone: Tone;
  isAd: boolean;
  /** chaves de votação do card (para atualizar contagens de quem já votou) */
  pollKeys: string[];
}

interface Props {
  meta: SlotMeta[];
  settings: AppSettings;
  popular: PopularItem[];
  pinned?: { title: string; poll: PollRef };
  sideAd?: AdCreative;
  children: ReactNode;
  articles: Record<string, { tone: Tone; node: ReactNode; slug: string }>;
  initialOpen?: string;
  /** Editoria que já começa selecionada (link compartilhado segue na categoria do post). */
  initialCat?: string;
  /** link compartilhado: post na frente até o leitor trocar de editoria/voltar ao início */
  shared?: { id: string; homeIndex: number };
  siteUrl: string;
}

const LOGO = '/logo-poptime-branco.png';
const ARROW = (r: number) => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: `rotate(${r}deg)` }}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);
const SEARCH_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" style={{ flex: 'none', opacity: 0.55 }}>
    <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
  </svg>
);

export function PopApp({ meta, settings, popular, pinned, sideAd, children, articles, initialOpen, initialCat, shared, siteUrl }: Props) {
  const feedRef = useRef<HTMLDivElement>(null);
  const lastTop = useRef(0);
  const idleT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toastT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const raf = useRef(0);
  // quem já passou de card sozinho já sabe o gesto: a dica não volta mais
  const knows = useRef(false);
  const activeIdRef = useRef<string | undefined>(undefined);

  const [chip, setChip] = useState(() => {
    const i = initialCat ? settings.pills.filter((p) => p.visible).findIndex((p) => p.key === initialCat) : -1;
    return i > 0 ? i : 0;
  });
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const [idle, setIdle] = useState(false);
  const [openId, setOpenId] = useState<string | null>(initialOpen || null);
  const [closing, setClosing] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [guideTones, setGuideTones] = useState<Record<string, Tone>>({});
  // link compartilhado: depois que o leitor mexe nas editorias/início, a home volta à ordem normal
  const [restored, setRestored] = useState(false);

  const ready = useStore((s) => s.ready);
  const consent = useStore((s) => s.consent);

  const pills = useMemo(() => settings.pills.filter((p) => p.visible), [settings.pills]);
  const hintMs = Math.max(2, settings.hintSeconds) * 1000;

  // ---------- ordem: a da página, ou a da home depois que o leitor sai do post compartilhado ----------
  const order = useMemo(() => {
    if (!shared || !restored) return meta;
    const me = meta.find((m) => m.id === shared.id);
    const rest = meta.filter((m) => m.id !== shared.id);
    if (me && shared.homeIndex >= 0) rest.splice(Math.min(shared.homeIndex, rest.length), 0, me);
    return rest;
  }, [meta, shared, restored]);
  const reorder = shared && restored
    ? order.map((m, i) => `.slot[data-id="${m.id}"]{order:${i + 1}}`).join('') + `.slot[data-id="${shared.id}"]{order:${order.some((m) => m.id === shared.id) ? order.findIndex((m) => m.id === shared.id) + 1 : 9999}}`
    : '';

  // ---------- filtro (editoria) e busca ----------
  const terms = useMemo(() => expandQuery(query, settings.synonyms), [query, settings.synonyms]);
  const { visible, count } = useMemo(() => {
    const f = pills[chip] && pills[chip].key !== 'all' ? pills[chip].key : null;
    const vis: string[] = [];
    let n = 0;
    for (const m of order) {
      const hiddenShared = restored && shared && m.id === shared.id && shared.homeIndex < 0 && !terms.length && (!pills[chip] || pills[chip].key === 'all');
      const ok = hiddenShared ? false : terms.length
        ? !m.isAd && matches(m.text, terms)
        : f === null || m.cats.indexOf(f) >= 0;
      if (ok) { vis.push(m.id); if (!m.isAd) n++; }
    }
    return { visible: vis, count: n };
  }, [order, terms, chip, pills, restored, shared]);
  const visibleSet = useMemo(() => new Set(visible), [visible]);
  const searching = terms.length > 0;
  const noResults = searching && count === 0;

  // ---------- dica "arraste pra cima" ----------
  const armIdle = useCallback((ms?: number) => {
    clearTimeout(idleT.current);
    if (knows.current) return;
    idleT.current = setTimeout(() => {
      setIdle(true);
      idleT.current = setTimeout(() => { setIdle(false); armIdle(25000); }, 4800);
    }, ms || hintMs);
  }, [hintMs]);

  const say = useCallback((m: string) => {
    setToastMsg(m);
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToastMsg(''), 2400);
  }, []);

  const toTop = useCallback(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = 0;
    setActive(0); setIdle(false); armIdle();
  }, [armIdle]);

  // ---------- montagem ----------
  useEffect(() => {
    initStore();
    armIdle();
    return () => { clearTimeout(idleT.current); clearTimeout(toastT.current); cancelAnimationFrame(raf.current); };
  }, [armIdle]);

  // qualquer uso do card (toque, clique, mouse, rolar texto, teclado) adia a dica
  useEffect(() => {
    let last = 0;
    const poke = () => {
      const now = Date.now();
      if (now - last < 250) return;
      last = now;
      setIdle(false);
      armIdle();
    };
    const evs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
    evs.forEach((e) => window.addEventListener(e, poke, { passive: true }));
    document.addEventListener('scroll', poke, { capture: true, passive: true });
    return () => {
      evs.forEach((e) => window.removeEventListener(e, poke));
      document.removeEventListener('scroll', poke, { capture: true });
    };
  }, [armIdle]);

  // rodinha do mouse = um card por gesto, igual ao swipe do celular
  const stepRef = useRef<(d: number) => void>(() => {});
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    return onFeedWheel(el, (d) => stepRef.current(d));
  }, []);

  useEffect(() => {
    if (!ready) return;
    refreshVoted(meta.flatMap((m) => m.pollKeys).concat(pinned ? [pinned.poll.key] : []));
  }, [ready, meta, pinned]);

  useEffect(() => { if (consent === 'all') enableAnalytics(); else if (consent) denyAnalytics(); }, [consent]);

  // ---------- pageviews: cada card é uma página ----------
  // conta quando o card fica ≥50% na tela por 1 s (1 vez por sessão); soma o tempo na tela
  const viewCtx = useRef({ visible, list: 'home', open: !!openId });
  viewCtx.current = { visible, list: terms.length ? 'busca' : pills[chip]?.key || 'all', open: !!openId };
  const byId = useMemo(() => new Map(meta.map((m) => [m.id, m])), [meta]);
  const view = useCallback((id: string) => {
    const m = byId.get(id);
    if (!m || m.isAd || !m.slug) return;
    const i = viewCtx.current.visible.indexOf(id);
    countView({ id, slug: m.slug, title: m.title || '', format: m.format, position: i >= 0 ? i + 1 : undefined, list: viewCtx.current.list });
  }, [byId]);
  useEffect(() => {
    const root = feedRef.current;
    if (!root || !ready || openId) return;
    const inView = new Set<string>();
    const since = new Map<string, number>();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const start = (id: string) => {
      if (since.has(id) || document.visibilityState !== 'visible') return;
      since.set(id, performance.now());
      timers.set(id, setTimeout(() => view(id), 1000));
    };
    const stop = (id: string) => {
      const t0 = since.get(id);
      if (t0 === undefined) return;
      since.delete(id); clearTimeout(timers.get(id)); timers.delete(id);
      addDwell(id, performance.now() - t0);
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.id;
        if (!id || byId.get(id)?.isAd) continue;
        if (e.isIntersecting && e.intersectionRatio >= 0.5) { inView.add(id); start(id); } else { inView.delete(id); stop(id); }
      }
    }, { root, threshold: [0, 0.5, 1] });
    root.querySelectorAll<HTMLElement>('.slot[data-id]').forEach((el) => io.observe(el));
    const onVis = () => { if (document.visibilityState === 'visible') inView.forEach(start); else [...since.keys()].forEach(stop); };
    document.addEventListener('visibilitychange', onVis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', onVis); [...since.keys()].forEach(stop); };
  }, [ready, openId, byId, view]);
  // matéria aberta (pelo card, pela busca, pelos populares ou por link direto): mesma página do card
  useEffect(() => {
    if (!ready || !openId) return;
    view(openId);
    const t0 = performance.now();
    return () => addDwell(openId, performance.now() - t0);
  }, [ready, openId, view]);

  // ---------- rolagem do feed ----------
  const onScroll = useCallback(() => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const el = feedRef.current;
      if (!el) return;
      const i = Math.round(el.scrollTop / Math.max(1, el.clientHeight - 56));
      const d = el.scrollTop >= lastTop.current ? 'fwd' : 'back';
      lastTop.current = el.scrollTop;
      if (i > 0) knows.current = true;
      setDir(d);
      setActive((prev) => {
        return i;
      });
      setIdle(false);
      armIdle(4000);
    });
  }, [armIdle, meta, visible]);

  const step = useCallback((d: number) => {
    const el = feedRef.current;
    if (!el || openId) return;
    el.scrollBy({ top: d * (el.clientHeight - 56), behavior: 'smooth' });
  }, [openId]);

  stepRef.current = step;

  const closeArticle = useCallback(() => {
    if (closing) return;
    setClosing(true);
    setTimeout(() => {
      setOpenId(null); setClosing(false); armIdle();
      if (initialOpen && window.location.pathname !== '/') window.history.replaceState(null, '', '/');
    }, 300);
  }, [closing, armIdle, initialOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tg = (e.target as HTMLElement | null)?.tagName || '';
      if (tg === 'INPUT' || tg === 'TEXTAREA') return;
      if (settings.desktopKeys && e.key === 'ArrowDown') { e.preventDefault(); step(1); }
      if (settings.desktopKeys && e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
      if (settings.desktopKeys && !openId && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.target as HTMLElement | null)?.closest?.('.pager')) {
        const pg = feedRef.current?.querySelector<HTMLElement>(`.slot[data-id="${activeIdRef.current}"] .pager`);
        if (pg) { e.preventDefault(); pg.scrollBy({ left: (e.key === 'ArrowLeft' ? -1 : 1) * pg.clientWidth, behavior: 'smooth' }); }
      }
      if (e.key === 'Escape' && openId) closeArticle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, openId, closeArticle, settings.desktopKeys]);

  const go = useCallback((id: string) => {
    setRestored(true);
    const home = shared ? [...order.filter((m) => m.id !== shared.id)] : order;
    if (shared && shared.homeIndex >= 0) { const me = meta.find((m) => m.id === shared.id); if (me) home.splice(Math.min(shared.homeIndex, home.length), 0, me); }
    const idx = home.findIndex((m) => m.id === id);
    if (idx < 0) return;
    if (query || chip !== 0) { setQuery(''); setChip(0); }
    setTimeout(() => {
      const el = feedRef.current;
      if (el) el.scrollTo({ top: idx * (el.clientHeight - 56), behavior: 'smooth' });
    }, 30);
  }, [meta, order, shared, query, chip]);

  const goHome = () => { setRestored(true); setQuery(''); setChip(0); setOpenId(null); toTop(); };

  // ---------- compartilhar ----------
  const share = useCallback((path?: string, text?: string) => {
    const url = new URL(path || window.location.pathname, siteUrl || window.location.origin);
    url.searchParams.set('utm_source', 'share');
    const href = url.toString();
    track('share', { path: url.pathname });
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) { nav.share({ url: href, text }).catch(() => {}); return; }
    navigator.clipboard?.writeText(href).then(
      () => say('Link copiado · ' + url.host + url.pathname.replace(/^(.{14}).+$/, '$1…') + '?utm_source=share'),
      () => say(href),
    );
  }, [siteUrl, say]);

  // matéria fechada (depois de a capa gravar o ponto do vídeo): o card retoma
  const wasOpen = useRef(!!openId);
  useEffect(() => {
    if (wasOpen.current && !openId) window.dispatchEvent(new CustomEvent('poptime-article', { detail: false }));
    wasOpen.current = !!openId;
  }, [openId]);

  const openArticle = useCallback((id: string) => {
    // antes de montar a matéria: o vídeo do card pausa e guarda o ponto/som (AutoVideo)
    window.dispatchEvent(new CustomEvent('poptime-article', { detail: true }));
    setOpenId(id); setIdle(false);
    track('article_open', { id });
    const a = articles[id];
    if (a) window.history.pushState({ article: id }, '', '/' + a.slug);
  }, [articles]);

  useEffect(() => {
    const onPop = () => { if (openId) { setOpenId(null); setClosing(false); } };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [openId]);

  const setGuideTone = useCallback((id: string, t: Tone) => {
    setGuideTones((g) => (g[id] && g[id].bg === t.bg ? g : { ...g, [id]: t }));
  }, []);

  // ---------- cor do fundo ----------
  const activeId = visible[Math.min(active, Math.max(0, visible.length - 1))];
  const activeMeta = meta.find((m) => m.id === activeId);
  activeIdRef.current = activeId;
  const activeTone = noResults || !activeMeta ? PRESETS.graphite : guideTones[activeMeta.id] || activeMeta.tone;
  const c = stageColors(activeTone, settings.tintPercent);
  const bandTop = `linear-gradient(to bottom, ${c.fadeA} 0%, ${c.fadeB} 45%, ${c.fadeC} 100%)`;
  const bandBottom = `linear-gradient(to top, ${c.fadeA} 0%, ${c.fadeB} 62%, ${c.fadeC} 100%)`;

  const needConsent = ready && consent === null && !openId;
  const peekOn = idle && !openId && ready && consent !== null && !toastMsg;
  const peekId = peekOn && active < visible.length - 1 ? activeId : null;

  const ctx: FeedCtxValue = useMemo(() => ({
    visible: visibleSet, peekId, openArticle, share, toast: say, setGuideTone, bumpIdle: () => armIdle(),
  }), [visibleSet, peekId, openArticle, share, say, setGuideTone, armIdle]);

  const onQuery = (v: string) => { setRestored(true); setQuery(v); toTop(); };
  const clearSearch = () => { setQuery(''); setChip(0); toTop(); };
  const resultCount = count + (count === 1 ? ' resultado para' : ' resultados para');
  useEffect(() => {
    if (!searching) return;
    const t = setTimeout(() => track('search', { q_len: query.length, results: count }), 800);
    return () => clearTimeout(t);
  }, [searching, query, count]);

  const art = openId ? articles[openId] : null;
  const stageCls = 'pt stage' + (settings.glass ? '' : ' no-glass') + (settings.photoBlend ? ' blend' : '');

  const chipsEl = (cls: string) => pills.map((p, i) => (
    <button key={p.key} type="button" onClick={() => { setRestored(true); setChip(i); toTop(); }} className={cls + (chip === i ? ' on' : '')}><PillIcon k={p.key} size={cls.includes('sidepill') ? 18 : 14} />{p.label}</button>
  ));

  return (
    <FeedCtx.Provider value={ctx}>
      <div className={stageCls} style={{ backgroundColor: c.bgBase } as CSSProperties}>
        <div className="glow" aria-hidden="true" style={{ ['--glow' as string]: c.bgGlow } as CSSProperties} />
        <div className="topdark" aria-hidden="true" />
        <div className="dtopfade d-only" aria-hidden="true" style={{ background: bandTop }} />
        <div className="dwrap">
          {/* ---------- lateral esquerda (desktop) ---------- */}
          <aside className="dside l d-only" aria-label="Navegação">
            <section className="wcard" style={{ background: '#24212A', color: '#FFFFFF', padding: 12, gap: 8 }}>
              <label style={{ height: 42, boxSizing: 'border-box', borderRadius: 21, background: 'rgba(255,255,255,.08)', color: '#FFFFFF', padding: '0 4px 0 14px', display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
                {SEARCH_ICON}
                <span className="u-hidden-label">Buscar no POPTime</span>
                <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Buscar artista, assunto, BBB…" enterKeyHint="search" style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', color: '#FFFFFF', fontSize: 16, outline: 'none' }} />
                {searching && (
                  <button type="button" onClick={clearSearch} aria-label="Limpar busca" style={{ width: 34, height: 34, border: 0, borderRadius: 17, background: 'rgba(255,255,255,.1)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                )}
              </label>
              {searching && <div className="pop" style={{ fontSize: 12, fontWeight: 600, opacity: 0.75, padding: '0 6px' }}>{resultCount} “{query}”</div>}
            </section>
            <section className="wcard" style={{ background: '#24212A', color: '#FFFFFF', padding: 12, gap: 8 }}>
              <nav aria-label="Editorias" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{chipsEl('pill sidepill')}</nav>
            </section>
            {sideAd && (
              <section className="wcard" style={{ color: '#FFFFFF', padding: 10, gap: 6 }}>
                <span className="kick" style={{ opacity: 0.5, padding: '2px 4px 0' }}>Publicidade</span>
                <AdSlot creative={sideAd} placement="desktop_side" style={{ height: 250, borderRadius: 12 }} />
              </section>
            )}
            <div style={{ flex: 1 }} />
            {settings.desktopKeys && (
              <section className="wcard keys" aria-label="Atalhos do teclado">
                <div><span className="kbd" title="Seta para cima">{ARROW(0)}</span><span className="kbd" title="Seta para baixo">{ARROW(180)}</span><span>Trocar de card</span></div>
                <div><span className="kbd" title="Seta para a esquerda">{ARROW(-90)}</span><span className="kbd" title="Seta para a direita">{ARROW(90)}</span><span>Páginas do guide</span></div>
                <div><span className="kbd wide">esc</span><span>Fechar a matéria</span></div>
              </section>
            )}
          </aside>

          {/* ---------- coluna do app ---------- */}
          <div className="app">
            <div className="m-only" aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 62, zIndex: 3, pointerEvents: 'none', background: bandTop }} />
            <header style={{ height: 56, position: 'absolute', left: 0, right: 0, top: 0, zIndex: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <button type="button" onClick={goHome} aria-label="POPTime, voltar ao início" style={{ border: 0, background: 'transparent', padding: 6, display: 'flex' }}>
                <img src={LOGO} alt="poptime" width={95} height={26} className="logo" />
              </button>
            </header>

            <main
              ref={feedRef}
              onScroll={onScroll}
              className={'sb' + (settings.toss ? ' toss' : '') + (dir === 'back' ? ' back' : '')}
              style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', paddingTop: 56, scrollPaddingTop: 56, overflowY: 'auto', scrollSnapType: 'y mandatory', zIndex: 1, ...(reorder ? { display: 'flex', flexDirection: 'column' } : null) }}
              aria-label="Feed"
            >
              {reorder && <style>{'main>.slot{flex:none}' + reorder}</style>}
              {noResults && (
                <div className="slot">
                  <div className="card glass pop" style={{ background: 'rgba(255,255,255,.1)', padding: 22, gap: 14 }}>
                    <MediaBox className="round" style={{ height: 240 }} media={{ kind: 'gif', label: 'GIF de “não achei”' }} />
                    <h2 className="H" style={{ fontSize: 44 }}>Nada por aqui ainda</h2>
                    <p style={{ margin: 0, fontSize: 14, opacity: 0.75 }}>Tente outro termo. Em alta agora:</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {settings.noResultSuggestions.map((sg) => (
                        <button key={sg} type="button" onClick={() => { setQuery(sg); toTop(); }} className="pill">{sg}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {children}
            </main>

            <div className="m-only" aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 118, zIndex: 14, pointerEvents: 'none', background: bandBottom }} />

            {/* pílulas + busca, perto dos dedos */}
            <div className="m-only" role="region" aria-label="Busca e editorias" style={{ position: 'absolute', left: 0, right: 0, bottom: 12, zIndex: 15, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {!searching ? (
                <nav aria-label="Editorias" className="sb" style={{ height: 34, display: 'flex', gap: 6, overflowX: 'auto', padding: '0 14px' }}>{chipsEl('pill')}</nav>
              ) : (
                <div className="pop" style={{ height: 34, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '0 14px' }}>
                  <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{resultCount} “{query}”</span>
                  <button type="button" onClick={clearSearch} className="pill" style={{ flex: 'none' }}>Voltar ao início</button>
                </div>
              )}
              <label style={{ margin: '0 14px', height: 44, boxSizing: 'border-box', borderRadius: 22, background: 'rgba(255,255,255,.88)', WebkitBackdropFilter: 'blur(18px)', backdropFilter: 'blur(18px)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.6)', color: '#121014', padding: '0 4px 0 14px', display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
                {SEARCH_ICON}
                <span className="u-hidden-label">Buscar no POPTime</span>
                <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Buscar artista, assunto, BBB…" enterKeyHint="search" style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', color: '#121014', fontSize: 16, outline: 'none' }} />
                {searching && (
                  <button type="button" onClick={clearSearch} aria-label="Limpar busca e voltar ao início" className="pop" style={{ width: 36, height: 36, border: 0, borderRadius: 18, background: 'rgba(18,16,20,.08)', color: '#121014', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                )}
              </label>
            </div>

            {art && (
              <ArticleOverlay tone={art.tone} closing={closing} onClose={closeArticle} onShare={() => share('/' + art.slug)}>
                {art.node}
              </ArticleOverlay>
            )}

            {needConsent && (
              <div role="dialog" aria-label="Privacidade" className="toastin glass consent" style={{ position: 'absolute', left: 14, right: 14, bottom: 100, zIndex: 50, background: 'rgba(255,255,255,.92)', WebkitBackdropFilter: 'blur(18px)', backdropFilter: 'blur(18px)', color: '#121014', borderRadius: 22, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="H" style={{ fontSize: 26 }}>Sem cadastro, sem rastro</div>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: '#5F5A63' }}>Votos e progresso ficam só neste aparelho. Medição e anúncios personalizados só com seu ok (<a href="/privacidade" style={{ color: 'inherit', textDecorationThickness: 1, textUnderlineOffset: 2 }}>LGPD</a>).</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => { setConsent('essential'); armIdle(); }} className="btn" style={{ flex: 1, background: 'rgba(18,16,20,.08)' }}>Só essenciais</button>
                  <button type="button" onClick={() => { setConsent('all'); armIdle(); }} className="btn" style={{ flex: 1, background: '#121014', color: '#FFFFFF' }}>Aceitar tudo</button>
                </div>
              </div>
            )}

            {toastMsg && (
              <div role="status" className="toastin" style={{ position: 'absolute', left: 24, right: 24, top: 64, zIndex: 60, background: 'rgba(255,255,255,.92)', color: '#121014', borderRadius: 16, padding: '13px 16px', fontSize: 14, fontWeight: 600, textAlign: 'center' }}>{toastMsg}</div>
            )}
          </div>

          {/* ---------- lateral direita (desktop) ---------- */}
          <aside className="dside d-only" aria-label="Populares e enquete">
            {popular.length > 0 && (
              <section className="wcard" style={{ background: '#24212A', color: '#FFFFFF', gap: 4, padding: '14px 12px' }}>
                {popular.map((p, i) => (
                  <button key={p.id} type="button" onClick={() => go(p.id)} className="poprow">
                    <span className="H" style={{ fontSize: 28, width: 20, opacity: 0.6 }}>{i + 1}</span>
                    <MediaBox media={p.media} still badge={false} credit={false} sizes="52px" placeholder="" style={{ width: 52, height: 52, borderRadius: 12, fontSize: 8 }} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', opacity: 0.6 }}>{p.formatLabel}</span>
                      <span style={{ display: 'block', fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>{p.title}</span>
                    </span>
                  </button>
                ))}
              </section>
            )}
            {pinned && (
              <section className="wcard" style={{ background: '#24212A', color: '#FFFFFF' }}>
                <h2 className="H" style={{ fontSize: 26 }}>{pinned.title}</h2>
                <PollOptions poll={pinned.poll} variant="fixa" />
              </section>
            )}
          </aside>
        </div>
      </div>
    </FeedCtx.Provider>
  );
}
