'use client';
import { useMemo, useState } from 'react';
import { PRESETS, PRESET_NAMES, type ToneKey } from '@/lib/color';
import { FORMAT_LABEL, type Format } from '@/lib/content/types';
import { orderFeed } from '@/lib/content/feed';
import { PILLS_MAX, TONE_KEYS, newPillKey, type FeedSave } from '@/lib/painel/admin-shared';
import { salvarFeed } from '@/app/(painel)/[slug]/admin-actions';
import { Down, Rule, Stepper, Up, useAct } from './ui';

export interface FeedRow {
  id: string; title: string; format: Format; cats: string[];
  tone: ToneKey; toneHex?: string | null; contentPreset: boolean; photoBg: string | null;
  position: number | null; hidden: boolean; override: ToneKey | null;
}
export interface PollOpt { key: string; label: string; q: string }

const COLOR_MODES: [FeedSave['colorMode'], string, string][] = [
  ['auto', 'Automática pela foto', 'A cor de cada bloco vem da foto de destaque; o texto fica preto ou branco pelo contraste.'],
  ['preset', 'Presets', 'Cada bloco usa a cor escolhida no Studio (ou a que você trocar aqui).'],
  ['neutro', 'Neutro', 'Todos os blocos em grafite, sem cor própria. Bom para dias de notícia pesada.'],
];

/** Editor da seção "Home e feed": tudo fica em rascunho na tela até "Salvar alterações". */
export function FeedEditor({ k, rows, initial, polls, popularAuto, canEdit }: {
  k: string; rows: FeedRow[]; initial: FeedSave; polls: PollOpt[]; popularAuto: string[]; canEdit: boolean;
}) {
  const [s, setS] = useState<FeedSave>(initial);
  const [base, setBase] = useState(JSON.stringify(initial));
  const dirty = JSON.stringify(s) !== base;
  const { run, pending, toast } = useAct();
  const set = <K extends keyof FeedSave>(key: K, v: FeedSave[K]) => setS((o) => ({ ...o, [key]: v }));
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const hidden = new Set(s.hidden);
  const fixedMap = new Map(Object.entries(s.fixed));
  const visible = orderFeed(rows.filter((r) => !hidden.has(r.id)), fixedMap, { pinGuide: s.pinGuide, mixFormats: s.mixFormats });
  const hiddenRows = rows.filter((r) => hidden.has(r.id));

  const toneOf = (r: FeedRow): { bg: string; key: ToneKey | null; name: string } => {
    const o = s.tones[r.id];
    if (s.colorMode === 'neutro') return { bg: PRESETS.graphite.bg, key: 'graphite', name: 'Neutro' };
    if (o) return { bg: PRESETS[o].bg, key: o, name: PRESET_NAMES[o] };
    if (s.colorMode === 'auto' && !r.contentPreset && r.photoBg) return { bg: r.photoBg, key: null, name: 'Automática pela foto' };
    if (r.toneHex) return { bg: r.toneHex, key: null, name: 'Cor escolhida no Studio' };
    return { bg: PRESETS[r.tone].bg, key: r.tone, name: PRESET_NAMES[r.tone] };
  };
  const cycle = (id: string) => {
    const cur = s.tones[id] || null;
    const i = cur ? TONE_KEYS.indexOf(cur) : -1;
    set('tones', { ...s.tones, [id]: i === TONE_KEYS.length - 1 ? null : TONE_KEYS[i + 1] });
  };
  const move = (i: number, d: -1 | 1) => {
    const a = visible.map((r) => r.id);
    const j = i + d;
    [a[i], a[j]] = [a[j], a[i]];
    const fixed = { ...s.fixed };
    fixed[a[j]] = j; // o card clicado fica fixo na nova posição
    if (a[i] in fixed) fixed[a[i]] = i; // vizinho que já era fixo acompanha a troca
    set('fixed', fixed);
  };
  const unfix = (id: string) => { const f = { ...s.fixed }; delete f[id]; set('fixed', f); };
  const toggleHidden = (id: string) => {
    const h = new Set(s.hidden);
    if (h.has(id)) h.delete(id); else h.add(id);
    set('hidden', [...h]);
  };

  const save = async () => {
    const ok = await run(() => salvarFeed(k, s), 'Feed salvo. O site já mostra a nova edição.');
    if (ok) setBase(JSON.stringify(s));
  };

  const uses = (key: ToneKey) => visible.filter((r) => toneOf(r).key === key).length;
  const [newHint, setNewHint] = useState('');
  const pillCount = (key: string) => key === 'all' ? 'todos os cards' : `${rows.filter((r) => r.cats.includes(key)).length} cards`;
  const movePill = (i: number, d: -1 | 1) => { const a = s.pills.slice(); [a[i], a[i + d]] = [a[i + d], a[i]]; set('pills', a); };
  const [newPill, setNewPill] = useState('');
  const addPill = () => {
    const label = newPill.trim().slice(0, 24);
    const key = label && newPillKey(label, s.pills.map((p) => p.key));
    if (!key) return;
    set('pills', [...s.pills, { key, label, visible: true }]);
    setNewPill('');
  };
  const removePill = (i: number) => {
    const p = s.pills[i];
    const n = rows.filter((r) => r.cats.includes(p.key)).length;
    if (!confirm(`Remover a editoria “${p.label}”?` + (n ? `\n\n${n} card${n > 1 ? 's saem' : ' sai'} dessa pílula (o conteúdo continua no ar). Vale ao salvar.` : ''))) return;
    set('pills', s.pills.filter((_, j) => j !== i));
  };
  const pickedPoll = polls.find((p) => p.key === s.pinnedPoll?.key);
  const ro = !canEdit;

  return (
    <>
      {ro && <div className="ok" role="note">Você pode ver tudo aqui; só editores mudam a home.</div>}
      <fieldset disabled={ro} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <div className="rise" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <section className="panel" style={{ flex: '2 1 420px', minWidth: 0 }}>
            <div className="hrow" style={{ justifyContent: 'space-between' }}>
              <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Ordem do feed · edição de hoje</h2>
              <button type="button" className="btn soft" style={{ height: 32, fontSize: 12 }} disabled={!Object.keys(s.fixed).length} onClick={() => set('fixed', {})}>Voltar à ordem automática</button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>
              Cards que você move ficam <strong>fixos</strong> naquela posição (📌). O resto segue por data, e conteúdo novo entra sozinho nos espaços livres.
            </p>
            {visible.map((r, i) => {
              const tn = toneOf(r);
              const isFixed = r.id in s.fixed;
              return (
                <div key={r.id} className="frow">
                  <span className="d" style={{ width: 24, fontSize: 20 }}>{i + 1}</span>
                  <span className="tag soft">{FORMAT_LABEL[r.format]}</span>
                  <span className="t" title={r.title}>{r.title}</span>
                  {isFixed && <button type="button" className="tag soft" style={{ border: 0 }} title="Fixo nesta posição. Clique para soltar." aria-label={`Soltar ${r.title} (volta para a ordem automática)`} onClick={() => unfix(r.id)}>📌 fixo ×</button>}
                  <button type="button" className={`dot${tn.key === null ? ' auto' : ''}`} style={{ background: tn.bg }} title={tn.name} aria-label={`Cor do card: ${tn.name}. Clique para trocar`} onClick={() => cycle(r.id)} disabled={s.colorMode === 'neutro'} />
                  <button type="button" className="btn soft" style={{ height: 30, fontSize: 12, padding: '0 10px' }} onClick={() => toggleHidden(r.id)}>Ocultar</button>
                  <button type="button" className="ic" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}><Up /></button>
                  <button type="button" className="ic" aria-label="Descer" disabled={i === visible.length - 1} onClick={() => move(i, 1)}><Down /></button>
                </div>
              );
            })}
            {!visible.length && <div className="muted" style={{ padding: 16, textAlign: 'center' }}>Nenhum conteúdo publicado ainda.</div>}
            {!!hiddenRows.length && (
              <>
                <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>Ocultos da home ({hiddenRows.length})</div>
                {hiddenRows.map((r) => (
                  <div key={r.id} className="frow" style={{ background: '#F4F3F1' }}>
                    <span className="tag soft">{FORMAT_LABEL[r.format]}</span>
                    <span className="t" style={{ opacity: 0.5 }}>{r.title}</span>
                    <button type="button" className="btn soft" style={{ height: 30, fontSize: 12, padding: '0 10px', background: '#FFFFFF' }} onClick={() => toggleHidden(r.id)}>Mostrar</button>
                  </div>
                ))}
                <p className="muted" style={{ margin: 0, fontSize: 12 }}>Ocultos continuam no ar pelo link direto e na busca; só saem da home.</p>
              </>
            )}
          </section>

          <section className="panel" style={{ flex: '1 1 260px', minWidth: 0 }}>
            <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Regras do feed</h2>
            <Rule label="Anúncios no feed" desc="Card de publicidade entre os conteúdos" on={s.feedAds} onChange={(v) => set('feedAds', v)} />
            <div className="hrow" style={{ justifyContent: 'space-between', opacity: s.feedAds ? 1 : 0.4 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Anúncio a cada</span>
              <Stepper label="Anúncio a cada" value={s.adEvery} min={2} max={20} unit=" cards" onChange={(v) => set('adEvery', v)} />
            </div>
            <div className="hrow" style={{ justifyContent: 'space-between', opacity: s.feedAds ? 1 : 0.4 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Primeiro anúncio após</span>
              <Stepper label="Primeiro anúncio após" value={s.adStartAfter} min={1} max={20} unit=" cards" onChange={(v) => set('adStartAfter', v)} />
            </div>
            <Rule label="Fixar guide do dia no topo" desc="O guide mais recente abre a edição" on={s.pinGuide} onChange={(v) => set('pinGuide', v)} />
            <Rule label="Alternar leitura e interação" desc="Evita dois cards do mesmo tipo seguidos" on={s.mixFormats} onChange={(v) => set('mixFormats', v)} />
            <Rule label="Reativar acervo automaticamente" desc="Em breve: sugere replays em datas de aniversário" on={false} disabled />
          </section>

          <section className="panel" style={{ flex: '1 1 100%', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Cores dos blocos</h2>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>Preto e magenta ficam no topo e na busca. Cada bloco ganha a própria cor: clique na bolinha de cada card na lista acima para trocar.</p>
              </div>
              <div role="radiogroup" aria-label="Modo de cor" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {COLOR_MODES.map(([m, l]) => (
                  <button key={m} type="button" role="radio" aria-checked={s.colorMode === m} className={`btn ${s.colorMode === m ? 'ink' : 'soft'}`} style={{ height: 36, fontSize: 13 }} onClick={() => set('colorMode', m)}>{l}</button>
                ))}
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{COLOR_MODES.find((m) => m[0] === s.colorMode)?.[2]}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 10 }}>
              {TONE_KEYS.map((key) => (
                <div key={key} style={{ borderRadius: 16, background: PRESETS[key].bg, color: PRESETS[key].fg, height: 110, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: 12, boxSizing: 'border-box', opacity: s.colorMode === 'neutro' && key !== 'graphite' ? 0.35 : 1 }}>
                  <div className="d" style={{ fontSize: 22 }}>{PRESET_NAMES[key]}</div>
                  <div style={{ fontSize: 11, opacity: 0.8 }}>{PRESETS[key].bg} · {uses(key)} {uses(key) === 1 ? 'card' : 'cards'}</div>
                </div>
              ))}
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>No modo automático, a cor vem da foto de destaque e o texto fica preto ou branco conforme o contraste. Os presets entram quando o bloco não tem foto (bolinha riscada = cor da foto).</p>
          </section>

          <section className="panel" style={{ flex: '1 1 380px', minWidth: 0 }}>
            <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Experiência do app</h2>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>Vale para o app e para o desktop, que é a mesma tela mais larga.</p>
            <div className="hrow" style={{ justifyContent: 'space-between' }}>
              <span className="rule" style={{ width: 'auto', padding: 0 }}><span><b>Cor do card no fundo</b><small>Quanto da cor do card tinge o fundo escuro</small></span></span>
              <Stepper label="Cor do card no fundo" value={s.tintPercent} min={10} max={60} step={5} unit="%" onChange={(v) => set('tintPercent', v)} />
            </div>
            <div className="hrow" style={{ justifyContent: 'space-between' }}>
              <span className="rule" style={{ width: 'auto', padding: 0 }}><span><b>Dica “arraste pra cima”</b><small>O card dá um puxão pra cima após esse tempo parado</small></span></span>
              <Stepper label="Dica arraste pra cima" value={s.hintSeconds} min={2} max={15} unit=" s" onChange={(v) => set('hintSeconds', v)} />
            </div>
            <Rule label="Borda de vidro" desc="Contorno branco translúcido nos cards, fotos e vídeos" on={s.glass} onChange={(v) => set('glass', v)} />
            <Rule label="Fotos mescladas" desc="Degradê também nas fotos arredondadas (páginas do guide, fotos no meio da matéria). Nas retas ele já vale sempre" on={s.photoBlend} onChange={(v) => set('photoBlend', v)} />
            <Rule label="Troca de card “jogada”" desc="Card sai girando pra cima e o próximo entra de baixo" on={s.toss} onChange={(v) => set('toss', v)} />
            <Rule label="Setas do teclado no desktop" desc="↑ ↓ trocam de card, Esc fecha a matéria" on={s.desktopKeys} onChange={(v) => set('desktopKeys', v)} />
          </section>

          <section className="panel" style={{ flex: '1 1 380px', minWidth: 0 }}>
            <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Editorias</h2>
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>Viram as pílulas acima da busca, na ordem abaixo, e aparecem no Studio para marcar cada conteúdo. Escondidas somem só do atalho; removidas saem também dos conteúdos marcados com elas.</p>
            {s.pills.map((c, i) => (
              <div key={c.key} className="frow" style={{ background: c.visible ? 'transparent' : '#F4F3F1' }}>
                <input className="input" aria-label={`Nome da pílula ${c.label}`} value={c.label} maxLength={24}
                  onChange={(e) => set('pills', s.pills.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  style={{ width: 130, height: 34, fontSize: 13, fontWeight: 600, opacity: c.visible ? 1 : 0.5 }} />
                <span className="muted" style={{ flex: 1, fontSize: 12 }}>{pillCount(c.key)}</span>
                <button type="button" className="btn soft" style={{ height: 30, fontSize: 12, padding: '0 10px' }} disabled={c.key === 'all'}
                  onClick={() => set('pills', s.pills.map((x, j) => (j === i ? { ...x, visible: !x.visible } : x)))}>{c.visible ? 'Esconder' : 'Mostrar'}</button>
                <button type="button" className="ic" aria-label="Subir" disabled={i === 0} onClick={() => movePill(i, -1)}><Up /></button>
                <button type="button" className="ic" aria-label="Descer" disabled={i === s.pills.length - 1} onClick={() => movePill(i, 1)}><Down /></button>
                <button type="button" className="ic" aria-label={`Remover a editoria ${c.label}`} title="Remover editoria" disabled={c.key === 'all' || ro} onClick={() => removePill(i)}
                  style={{ visibility: c.key === 'all' ? 'hidden' : undefined }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
                </button>
              </div>
            ))}
            {!ro && s.pills.length < PILLS_MAX && (
              <div className="frow">
                <input className="input" aria-label="Nome da nova editoria" placeholder="Nova editoria (ex.: Moda)" value={newPill} maxLength={24}
                  onChange={(e) => setNewPill(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPill(); } }}
                  style={{ flex: 1, height: 34, fontSize: 13, fontWeight: 600 }} />
                <button type="button" className="btn" style={{ height: 34, fontSize: 12, padding: '0 14px' }} disabled={!newPill.trim()} onClick={addPill}>+ Adicionar</button>
              </div>
            )}

            <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>Desktop · coluna da direita</div>
            <div className="hrow" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13 }}>Populares agora</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {([['auto', 'Por participação'], ['manual', 'Manual']] as const).map(([m, l]) => (
                  <button key={m} type="button" className={`chip${s.popularMode === m ? ' on' : ''}`} onClick={() => set('popularMode', m)}>{l}</button>
                ))}
              </div>
            </div>
            {s.popularMode === 'auto' ? (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                Os 5 com mais votos e reações nos últimos 7 dias (recalculado a cada 10 min).
                {popularAuto.length ? <> Agora: {popularAuto.join(' · ')}.</> : null}
              </p>
            ) : (
              <>
                {s.popularManual.map((id, i) => (
                  <div key={id} className="frow" style={{ padding: '2px 0' }}>
                    <span className="d" style={{ width: 20, fontSize: 18 }}>{i + 1}</span>
                    <span className="t" style={{ fontSize: 13 }}>{byId.get(id)?.title || 'Conteúdo fora da edição'}</span>
                    <button type="button" className="ic" aria-label="Subir" disabled={i === 0} onClick={() => { const a = s.popularManual.slice(); [a[i], a[i - 1]] = [a[i - 1], a[i]]; set('popularManual', a); }}><Up /></button>
                    <button type="button" className="ic" aria-label="Tirar" onClick={() => set('popularManual', s.popularManual.filter((x) => x !== id))}>×</button>
                  </div>
                ))}
                {s.popularManual.length < 5 && (
                  <select className="input" aria-label="Adicionar aos populares" value="" style={{ height: 38, fontSize: 13 }}
                    onChange={(e) => e.target.value && set('popularManual', [...s.popularManual, e.target.value])}>
                    <option value="">+ Adicionar conteúdo ({s.popularManual.length}/5)</option>
                    {rows.filter((r) => !s.popularManual.includes(r.id)).map((r) => <option key={r.id} value={r.id}>{FORMAT_LABEL[r.format]} · {r.title}</option>)}
                  </select>
                )}
              </>
            )}
            <label className="field" style={{ fontSize: 13 }}>
              Enquete fixada
              <select className="input" value={s.pinnedPoll?.key || ''} style={{ height: 38, fontSize: 13 }}
                onChange={(e) => { const p = polls.find((x) => x.key === e.target.value); set('pinnedPoll', p ? { key: p.key, title: p.q } : null); }}>
                <option value="">Nenhuma</option>
                {polls.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </label>
            {s.pinnedPoll && (
              <label className="field" style={{ fontSize: 13 }}>
                Pergunta mostrada
                <input className="input" value={s.pinnedPoll.title} maxLength={120} style={{ height: 38, fontSize: 13 }} placeholder={pickedPoll?.q}
                  onChange={(e) => set('pinnedPoll', { key: s.pinnedPoll!.key, title: e.target.value })} />
              </label>
            )}

            <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>Sugestões quando a busca não acha nada</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {s.noResultSuggestions.map((n) => (
                <span key={n} className="chip" style={{ display: 'inline-flex', alignItems: 'center' }}>{n}
                  <button type="button" className="x" aria-label={`Tirar ${n}`} onClick={() => set('noResultSuggestions', s.noResultSuggestions.filter((x) => x !== n))}>×</button>
                </span>
              ))}
              {s.noResultSuggestions.length < 8 && (
                <form onSubmit={(e) => { e.preventDefault(); const v = newHint.trim(); if (v && !s.noResultSuggestions.includes(v)) set('noResultSuggestions', [...s.noResultSuggestions, v]); setNewHint(''); }} style={{ display: 'flex', gap: 6 }}>
                  <input className="input" value={newHint} onChange={(e) => setNewHint(e.target.value)} maxLength={24} placeholder="nova sugestão" aria-label="Nova sugestão" style={{ height: 32, width: 140, fontSize: 13 }} />
                  <button type="submit" className="btn soft" style={{ height: 32, fontSize: 12 }}>+</button>
                </form>
              )}
            </div>
          </section>
        </div>
      </fieldset>
      {dirty && canEdit && (
        <div className="savebar" role="region" aria-label="Alterações não salvas">
          <span>Alterações não salvas</span>
          <button type="button" className="btn soft" onClick={() => setS(JSON.parse(base))} disabled={pending}>Descartar</button>
          <button type="button" className="btn wh" onClick={save} disabled={pending}>{pending ? 'Salvando…' : 'Salvar alterações'}</button>
        </div>
      )}
      {toast}
    </>
  );
}
