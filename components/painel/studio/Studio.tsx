'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PRESETS, mix } from '@/lib/color';
import type { Format } from '@/lib/content/types';
import {
  FORMAT, FORMATS, blank, checklist, draftToCard, draftTone, photoColor, slugify, type AuthorOpt, type Draft,
} from '@/lib/studio/formats';
import { MediaField } from '@/components/painel/media/MediaField';
import { usePainel } from '@/components/painel/media/ctx';
import { actionFailed, STALE_EVENT } from '@/components/painel/stale';
import { criarAutor, salvarConteudo } from '@/app/(painel)/[slug]/studio/actions';
import { FormatEditor, structure, Txt, type SetFn } from './editors';
import { TonePicker } from './TonePicker';
import { DEFAULT_PILLS } from '@/lib/painel/admin-shared';
import { LinkButtons } from '@/components/painel/LinkButtons';

type Rec = Record<string, unknown>;

function setIn(o: unknown, path: (string | number)[], v: unknown): unknown {
  if (!path.length) return v;
  const [h, ...rest] = path;
  if (Array.isArray(o)) { const c = o.slice(); c[h as number] = setIn(c[h as number], rest, v); return c; }
  const r = (o && typeof o === 'object' ? o : {}) as Rec;
  return { ...r, [h]: setIn(r[h], rest, v) };
}

// Horários do Brasil (UTC−3, sem horário de verão)
const SP = 'America/Sao_Paulo';
const ymd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: SP, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const at = (day: Date, hm: string) => new Date(`${ymd(day)}T${hm}:00-03:00`);
const fmtWhen = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: SP, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const STATUS_LABEL: Record<Draft['status'], string> = { draft: 'rascunho', scheduled: 'agendado', published: 'publicado', archived: 'arquivado' };
// cópia local do que ainda não foi salvo (some ao salvar; vale 14 dias)
const LS = 'poptime-studio:';
const LS_DAYS = 14;
interface LocalCopy { d: Draft; at: number; isNew: boolean }
const fmtAt = (t: number) => new Intl.DateTimeFormat('pt-BR', { timeZone: SP, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(t));

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://poptime.com.br').replace(/^https?:\/\//, '');

export function Studio({ initial, authors: initialAuthors, isNew }: { initial: Draft; authors: AuthorOpt[]; isNew: boolean }) {
  const { k, role, reactions, editorias: eds } = usePainel();
  const editorias = eds || DEFAULT_PILLS.filter((p) => p.key !== 'all');
  const [d, setD] = useState<Draft>(initial);
  const [authors, setAuthors] = useState(initialAuthors);
  const [tab, setTab] = useState<'editor' | 'publish'>('editor');
  const [pv, setPv] = useState<'card' | 'full'>('card');
  // parte do guide que está sendo editada: a prévia vai junto para a mesma tela
  const [part, setPart] = useState(0);
  const trackPart = (e: { target: EventTarget | null }) => {
    const el = e.target instanceof Element ? e.target.closest('[id^="parte-"]') : null;
    if (el) setPart(Number(el.id.slice(6)) || 0);
  };
  const [saved, setSaved] = useState(isNew ? '' : 'Sem alterações');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [slot, setSlot] = useState<string>('agora');
  const [custom, setCustom] = useState('');
  const [newAuthor, setNewAuthor] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const frame = useRef<HTMLIFrameElement>(null);
  const fmt = FORMAT[d.format];

  const say = useCallback((m: string) => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 2600); }, []);
  const patch = useCallback((p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setDirty(true); }, []);
  const set: SetFn = useCallback((path, v) => { setD((x) => ({ ...x, data: setIn(x.data, path, v) as Rec })); setDirty(true); }, []);

  // aviso ao sair com alterações não salvas: fechar/recarregar a aba e links do próprio painel
  const reloading = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const on = (e: BeforeUnloadEvent) => { if (reloading.current) return; e.preventDefault(); e.returnValue = ''; };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const u = new URL(a.href, window.location.href);
      if (u.origin !== window.location.origin || (u.pathname === window.location.pathname && u.hash)) return;
      if (!window.confirm('Você tem alterações não salvas. Sair mesmo assim?\n\nUma cópia fica guardada neste navegador e aparece quando você abrir o conteúdo de novo.')) {
        e.preventDefault(); e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', on);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', on); document.removeEventListener('click', click, true); };
  }, [dirty]);

  // cópia automática no navegador enquanto há alteração não salva
  const savedOnce = useRef(false);
  const writeNow = useRef<() => void>(() => {});
  const [recover, setRecover] = useState<LocalCopy | null>(null);
  useEffect(() => {
    // enquanto a pessoa não decide recuperar/descartar, a cópia antiga não é sobrescrita
    if (!dirty || recover?.d.id === d.id) { writeNow.current = () => {}; return; }
    const write = () => { try { localStorage.setItem(LS + d.id, JSON.stringify({ d, at: Date.now(), isNew: isNew && !savedOnce.current })); } catch { /* sem espaço/privado */ } };
    writeNow.current = write;
    const t = setTimeout(write, 500);
    window.addEventListener('pagehide', write);
    return () => { clearTimeout(t); window.removeEventListener('pagehide', write); };
  }, [d, dirty, isNew, recover]);
  // grava na hora (sem esperar os 500 ms) se uma ação falhar ou se a tela sair/quebrar:
  // assim nem a última alteração se perde
  useEffect(() => {
    const flush = () => writeNow.current();
    window.addEventListener(STALE_EVENT, flush);
    return () => { window.removeEventListener(STALE_EVENT, flush); flush(); };
  }, []);
  useEffect(() => {
    try {
      let found: LocalCopy | null = null;
      const old = Date.now() - LS_DAYS * 86_400_000;
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (!key?.startsWith(LS)) continue;
        const x = JSON.parse(localStorage.getItem(key) || 'null') as LocalCopy | null;
        if (!x?.d || x.at < old) { localStorage.removeItem(key); continue; }
        // o mesmo conteúdo; ou, num conteúdo novo, um novo que nunca chegou a ser salvo
        const mine = x.d.id === initial.id || (isNew && x.isNew && x.d.format === initial.format);
        if (mine && (!found || x.at > found.at)) found = x;
      }
      if (found && JSON.stringify(found.d) !== JSON.stringify(initial)) setRecover(found);
    } catch { /* localStorage indisponível */ }
  }, [initial, isNew]);
  const recoverNow = () => {
    if (!recover) return;
    setD(recover.d); setDirty(true); setRecover(null);
    if (recover.d.id !== initial.id) window.history.replaceState(null, '', `/${k}/studio/${recover.d.id}`);
    say('Alterações recuperadas. Lembre de salvar.');
  };
  const discard = () => { if (recover) try { localStorage.removeItem(LS + recover.d.id); } catch { /* */ } setRecover(null); };

  // ---------- prévia (iframe com os componentes do app) ----------
  const card = useMemo(() => draftToCard(d, authors), [d, authors]);
  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: 'poptime-preview', card, mode: pv, page: d.format === 'guide' ? part : 0 }, window.location.origin);
  }, [card, pv, part, d.format]);
  useEffect(() => { const t = setTimeout(send, 120); return () => clearTimeout(t); }, [send]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'poptime-preview-ready') send();
      if (e.data?.type === 'poptime-preview-mode') setPv(e.data.mode === 'full' ? 'full' : 'card');
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [send]);

  // ---------- gravar ----------
  const checks = checklist(d);
  const okN = checks.filter((c) => c.ok).length;

  const whenIso = (): string | null => {
    const now = new Date(), tomorrow = new Date(Date.now() + 86_400_000);
    if (slot === 'hoje 09:00') return at(now, '09:00').toISOString();
    if (slot === 'hoje 18:00') return at(now, '18:00').toISOString();
    if (slot === 'amanhã 09:00') return at(tomorrow, '09:00').toISOString();
    if (slot === 'outro' && custom) return new Date(custom + ':00-03:00').toISOString();
    return null;
  };

  async function save(mode: 'draft' | 'publish' | 'schedule') {
    if (busy) return;
    if (mode !== 'draft' && okN < checks.length) { setTab('publish'); say(`Faltam ${checks.length - okN} itens do checklist`); return; }
    const when = mode === 'schedule' ? whenIso() : null;
    if (mode === 'schedule' && !when) { setTab('publish'); say('Escolha um horário em Agendamento'); return; }
    setBusy(true);
    try {
      const r = await salvarConteudo(k, d, mode, when);
      if (r.error) { say(r.error); return; }
      setD((x) => ({ ...x, status: r.status!, slug: r.slug!, publishAt: r.publishAt ?? null, publishedAt: r.status === 'published' ? x.publishedAt || r.savedAt! : x.publishedAt }));
      setDirty(false);
      savedOnce.current = true;
      try { localStorage.removeItem(LS + d.id); } catch { /* */ }
      const hm = new Intl.DateTimeFormat('pt-BR', { timeZone: SP, hour: '2-digit', minute: '2-digit' }).format(new Date());
      setSaved(`Salvo às ${hm}`);
      say(mode === 'publish' ? (published ? 'Atualizado no ar' : 'Publicado no feed') : mode === 'schedule' ? `Agendado para ${fmtWhen(r.publishAt!)}` : r.status === 'published' ? 'Atualizado no ar' : 'Rascunho salvo');
      if (isNew) window.history.replaceState(null, '', `/${k}/studio/${d.id}`);
    } catch {
      if (!navigator.onLine) { say('Sem conexão. Tente de novo.'); return; }
      // online e a chamada falhou: quase sempre o painel foi atualizado (deploy) com esta aba
      // aberta, e as ações antigas não existem mais. Guarda a cópia e recarrega.
      try { localStorage.setItem(LS + d.id, JSON.stringify({ d, at: Date.now(), isNew: isNew && !savedOnce.current })); } catch { /* */ }
      if (window.confirm('O painel foi atualizado enquanto esta aba estava aberta, e por isso não deu para salvar.\n\nRecarregar agora? Suas alterações ficam guardadas neste navegador e aparecem para recuperar.')) {
        reloading.current = true;
        window.location.reload();
      } else say('Não foi possível salvar. Recarregue a página para tentar de novo.');
    } finally {
      setBusy(false);
    }
  }

  function pickFormat(f: Format) {
    if (f === d.format) return;
    if (d.status !== 'draft') { say('Formato não muda depois de publicado'); return; }
    if (dirty && !confirm('Trocar o formato apaga os campos específicos deste. Continuar?')) return;
    patch({ format: f, tone: FORMAT[f].tone, kicker: FORMAT[f].kicker, data: blank(d.id, f, reactions), cover: FORMAT[f].cover ? d.cover : undefined });
  }

  async function addAuthor() {
    if (!newAuthor?.trim()) { setNewAuthor(null); return; }
    let r: Awaited<ReturnType<typeof criarAutor>>;
    try { r = await criarAutor(k, newAuthor); } catch { say(actionFailed()); return; }
    if (r.error || !r.author) { say(r.error || 'Erro'); return; }
    setAuthors((a) => [...a, r.author!].sort((x, y) => x.name.localeCompare(y.name)));
    patch({ authors: [...d.authors, r.author.id] });
    setNewAuthor(null);
  }

  const tone = draftTone(d);
  const st = structure(d);
  const seo = d.seoTitle || d.title;
  const slugShown = d.slug || slugify(d.title) || 'sem-titulo';
  const published = d.status === 'published';
  const statusLine = d.status === 'scheduled' && d.publishAt ? `agendado para ${fmtWhen(d.publishAt)}` : STATUS_LABEL[d.status];
  const canPublish = role !== 'colunista';
  const now = new Date();
  const slots: [string, boolean][] = [
    ['agora', true], ['hoje 09:00', at(now, '09:00') > now], ['hoje 18:00', at(now, '18:00') > now], ['amanhã 09:00', true], ['outro', true],
  ];

  // cor da tela: vem da foto; o seletor escolhe quando não há foto ou fixa uma cor por cima
  const photo = photoColor(d) || null;
  const cardPicker = (
    <TonePicker value={d.tone} auto={d.colorMode === 'auto'} photo={photo} compact={d.format === 'guide'}
      onAuto={() => patch({ colorMode: 'auto' })} onPick={(v) => patch({ tone: v, colorMode: photo ? 'preset' : 'auto' })} />
  );
  const catsPanel = (
    <section className="panel">
      <span className="lbl">Editorias · pílulas e busca</span>
      <div className="chips">
        {editorias.map(({ key: c, label: l, visible }) => {
          const on = d.cats.includes(c);
          return (
            <button key={c} type="button" aria-pressed={on} className={`chip${on ? ' on' : ''}`} title={visible ? undefined : 'Pílula escondida no site'}
              onClick={() => patch({ cats: on ? d.cats.filter((x) => x !== c) : [...d.cats, c] })}>{l}{visible ? '' : ' · oculta'}</button>
          );
        })}
      </div>
      {!editorias.length && <p className="muted note">Nenhuma editoria cadastrada. Crie em Home e feed → Editorias.</p>}
      <Txt label="Palavras para a busca · separe por vírgula" value={d.keywords} onChange={(v) => patch({ keywords: v })} placeholder="divas, pop, opinião" />
    </section>
  );

  return (
    <div className="studio">
      <header className="st-head">
        <Link href={`/${k}/conteudos`} aria-label="Voltar ao painel" className="ic" style={{ background: '#ECE9E6' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <div><div className="d" style={{ fontSize: 24 }}>Studio</div><div className="muted" style={{ fontSize: 12 }}>Conteúdos · {fmt.label} · {statusLine}</div></div>
        <div className="tabs" role="tablist">
          {([['editor', 'Editor'], ['publish', 'Publicação']] as const).map(([t, l]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tab${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>{l}</button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <span className="muted" style={{ fontSize: 12 }} role="status">{dirty ? 'Alterações não salvas' : saved}</span>
        {published && d.slug && <LinkButtons slug={d.slug} />}
        {/* no ar: um botão só, Atualizar (as mudanças entram no site); fora do ar: rascunho, agendar, publicar */}
        {!published && <button type="button" className="btn" onClick={() => save('draft')} disabled={busy}>Salvar rascunho</button>}
        {canPublish && !published && <button type="button" className="btn" disabled={busy} onClick={() => (tab === 'publish' && slot !== 'agora' ? save('schedule') : (setTab('publish'), say('Escolha o horário e toque em Agendar')))}>Agendar</button>}
        {published
          ? <button type="button" className="btn ink" onClick={() => save(canPublish ? 'publish' : 'draft')} disabled={busy}>Atualizar</button>
          : canPublish && <button type="button" className="btn ink" onClick={() => save('publish')} disabled={busy}>Publicar</button>}
      </header>

      {recover && (
        <div role="alert" className="st-recover pop">
          <span>Há alterações não salvas {recover.d.id === d.id ? 'deste conteúdo' : `de um conteúdo novo (${recover.d.title || 'sem título'})`} de {fmtAt(recover.at)}, guardadas neste navegador.</span>
          <button type="button" className="btn ink" onClick={recoverNow}>Recuperar</button>
          <button type="button" className="btn" onClick={discard}>Descartar</button>
        </div>
      )}

      {tab === 'editor' ? (
        <div className="st-grid">
          {/* FORMATO + ESTRUTURA */}
          <aside className="st-col">
            <section className="panel" style={{ gap: 4, padding: 12 }}>
              <span className="lbl" style={{ padding: '4px 10px 6px' }}>Formato</span>
              {FORMATS.map(([f, def]) => (
                <button key={f} type="button" className={`fmt${d.format === f ? ' on' : ''}`} onClick={() => pickFormat(f)} aria-pressed={d.format === f}>
                  <span className="dot" style={{ background: PRESETS[def.tone].bg }} />{def.label}
                </button>
              ))}
            </section>
            {d.format === 'materia' && <section className="panel" style={{ padding: 14 }}>
              <span className="lbl">{st.t}</span>
              {st.items.map((b, i) => (
                <a key={i} className="row" href={`#parte-${i - 1}`} style={{ background: i === 0 ? '#ECE9E6' : '#F4F3F1', textDecoration: 'none', color: 'inherit' }}>
                  <span style={{ width: 20, opacity: 0.6 }}>{i + 1}</span><span style={{ flex: 1 }}>{b.label}</span><span className="muted" style={{ fontSize: 11 }}>{b.note}</span>
                </a>
              ))}
              <p className="muted" style={{ margin: 0, fontSize: 11 }}>A publicidade entra sozinha, conforme a regra do painel.</p>
            </section>}
            {catsPanel}
          </aside>

          {/* EDITOR */}
          <main className="st-col" style={{ minWidth: 0 }} onFocusCapture={trackPart} onPointerDownCapture={trackPart}>
            <section className="panel">
              <div className="two-title">
                <label className="fl"><span className="lbl">Título · {d.title.length}/60</span>
                  <input className="in title" value={d.title} maxLength={120} onChange={(e) => patch({ title: e.target.value })} aria-invalid={d.title.length > 60} />
                </label>
                <label className="fl"><span className="lbl">Chapéu</span>
                  <input className="in" style={{ height: 48 }} value={d.kicker} maxLength={80} onChange={(e) => patch({ kicker: e.target.value })} />
                </label>
              </div>
              <label className="fl"><span className="lbl">Linha fina</span>
                <textarea className="in" style={{ minHeight: 64 }} value={d.dek} maxLength={400} onChange={(e) => patch({ dek: e.target.value })} />
              </label>
              <div className="fl"><span className="lbl">Autoria · aparece na pílula do canto{fmt.showsAuthors ? '' : ' (este formato não mostra)'}</span>
                <div className="chips">
                  {authors.map((a) => {
                    const on = d.authors.includes(a.id);
                    return (
                      <button key={a.id} type="button" aria-pressed={on} className={`chip${on ? ' on' : ''}`}
                        onClick={() => patch({ authors: on ? d.authors.filter((x) => x !== a.id) : [...d.authors, a.id] })}>
                        <span className="av-dot" style={a.avatar?.src ? { backgroundImage: `url(${a.avatar.src})` } : undefined} />{a.name}
                      </button>
                    );
                  })}
                  {role !== 'colunista' && (newAuthor === null
                    ? <button type="button" className="chip" onClick={() => setNewAuthor('')}>+ autor</button>
                    : <span className="chips"><input className="in" style={{ height: 34, width: 180 }} autoFocus placeholder="Nome do autor" value={newAuthor}
                        onChange={(e) => setNewAuthor(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAuthor(); } if (e.key === 'Escape') setNewAuthor(null); }} />
                        <button type="button" className="chip on" onClick={addAuthor}>Criar</button></span>)}
                  {!authors.length && newAuthor === null && <span className="muted note">Nenhum autor cadastrado ainda.</span>}
                </div>
              </div>
            </section>

            {fmt.cover && (
              <section className="panel">
                <div className="subhead"><span className="lbl">{fmt.cover === 'album' ? 'Capa do álbum' : 'Mídia de destaque'}</span>
                  {cardPicker}
                </div>
                <MediaField slot={fmt.cover} value={d.cover} onChange={(m) => patch({ cover: m })} />
              </section>
            )}

            {!fmt.cover && d.format !== 'guide' && (
              <section className="panel">
                <div className="subhead"><span className="lbl">Cor da tela · vem da primeira foto</span>{cardPicker}</div>
              </section>
            )}

            <FormatEditor d={d} set={set} cardPicker={cardPicker} reactions={reactions} />

          </main>

          {/* PRÉVIA */}
          <aside className="st-col st-pv">
            <div className="subhead"><span className="lbl">Prévia no app</span>
              <div className="chips" style={{ gap: 4 }}>
                {([['card', 'Card'], ['full', 'Completa']] as const).map(([m, l]) => (
                  <button key={m} type="button" className={`chip${pv === m ? ' on' : ''}`} style={{ height: 30, fontSize: 12 }} disabled={m === 'full' && d.format !== 'materia'}
                    title={m === 'full' && d.format !== 'materia' ? 'Só a matéria abre em tela cheia' : undefined} onClick={() => setPv(m)}>{l}</button>
                ))}
              </div>
            </div>
            <div className="pv" style={{ backgroundColor: mix(tone.bg, '#0B0B0B', 0.3) }}>
              <iframe ref={frame} src={`/${k}/previa`} title="Prévia do card no app" onLoad={send} />
            </div>
            <p className="muted note">A prévia usa os mesmos componentes do feed. Votos feitos aqui não contam.</p>
          </aside>
        </div>
      ) : (
        <div className="st-grid pub pop">
          <div className="st-col">
            <section className="panel">
              <span className="lbl">Busca e compartilhamento</span>
              <Txt label={`Título SEO · ${seo.length}/60`} value={d.seoTitle} onChange={(v) => patch({ seoTitle: v })} placeholder={d.title} />
              <label className="fl"><span className="lbl">Endereço</span>
                <div className="slugin"><span className="muted">{SITE}/</span>
                  <input className="in" value={d.slug} placeholder={slugify(d.title)} onChange={(e) => patch({ slug: slugify(e.target.value) || '' })} onBlur={(e) => patch({ slug: slugify(e.target.value) })} />
                </div>
              </label>
              <Txt label={`Descrição · ${(d.seoDescription || d.dek).length}/160`} value={d.seoDescription} onChange={(v) => patch({ seoDescription: v })} area placeholder={d.dek || 'Resumo que aparece no Google e ao compartilhar'} />
            </section>
            {canPublish && (
              <section className="panel">
                <span className="lbl">Agendamento</span>
                <div className="chips">
                  {slots.map(([t, ok]) => (
                    <button key={t} type="button" className={`chip${slot === t ? ' on' : ''}`} disabled={!ok} onClick={() => setSlot(t)}>{t === 'outro' ? 'outro horário' : t}</button>
                  ))}
                </div>
                {slot === 'outro' && <input className="in" type="datetime-local" value={custom} min={new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 16)} onChange={(e) => setCustom(e.target.value)} aria-label="Data e hora (Brasília)" style={{ maxWidth: 260 }} />}
                <div className="chips">
                  {slot === 'agora'
                    ? <button type="button" className="btn ink" disabled={busy} onClick={() => save('publish')}>{published ? 'Atualizar agora' : 'Publicar agora'}</button>
                    : <button type="button" className="btn ink" disabled={busy || (slot === 'outro' && !custom)} onClick={() => save('schedule')}>Agendar {slot === 'outro' ? '' : slot}</button>}
                  {d.status === 'scheduled' && d.publishAt && <span className="muted note">Agendado para {fmtWhen(d.publishAt)} (Brasília).</span>}
                </div>
                <p className="muted note">Horários de Brasília. Os horários fixos da edição diária ficam em Home e feed, no painel.</p>
              </section>
            )}
          </div>
          <div className="st-col">
            <section className="panel">
              <span className="lbl">Checklist · {okN}/{checks.length}</span>
              {checks.map((c) => (
                <div key={c.label} className="chk">
                  <span style={{ background: c.ok ? '#DCF2E6' : '#ECE9E6', color: c.ok ? '#0E5232' : '#5F5A63' }}>{c.ok ? '✓' : '!'}</span>
                  <span style={{ opacity: c.ok ? 1 : 0.7 }}>{c.label}</span>
                </div>
              ))}
            </section>
            <section className="panel">
              <span className="lbl">Resultado de busca</span>
              <div>
                <div style={{ fontSize: 12, color: '#2F6B3F' }}>{SITE}/{slugShown}</div>
                <div style={{ fontSize: 18, color: '#1A0DAB', marginTop: 2 }}>{seo || 'Título do conteúdo'} | POPTime</div>
                <div className="muted" style={{ fontSize: 13, lineHeight: 1.45, marginTop: 2 }}>{d.seoDescription || d.dek}</div>
              </div>
            </section>
          </div>
        </div>
      )}

      {toast && <div role="status" className="st-toast pop">{toast}</div>}
    </div>
  );
}
