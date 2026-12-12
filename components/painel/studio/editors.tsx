'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toneOf } from '@/lib/color';
import type { Media } from '@/lib/content/types';
import type { SlotKey } from '@/lib/studio/slots';
import type { MediaPick } from '@/lib/studio/media-types';
import {
  GUIDE_LABEL, GUIDE_PAGES, MATERIA_BLOCKS, REACTION_LABELS, RX_SUGGEST, draftTone, guidePage, materiaBlock, pollKey, ph,
  type BlockType, type Draft, type GuidePageType,
} from '@/lib/studio/formats';
import { MediaField } from '@/components/painel/media/MediaField';
import { parseEmbed } from '@/lib/embed';
import { TonePicker } from './TonePicker';
import { RichEditor } from './RichEditor';

type Path = (string | number)[];
export type SetFn = (path: Path, v: unknown) => void;
type Rec = Record<string, unknown>;
interface P {
  d: Draft; set: SetFn;
  /** seletor de cor do card (no guide, fica na capa) */
  cardPicker?: ReactNode;
  /** reações padrão das páginas novas do guide (Configurações) */
  reactions?: string[];
}

const s = (v: unknown) => (typeof v === 'string' ? v : '');
const arr = <T = Rec,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);

// ---------------------------------------------------------------- peças

export function Txt({ label, value, onChange, max, area, placeholder, rows }: {
  label: string; value: string; onChange: (v: string) => void; max?: number; area?: boolean; placeholder?: string; rows?: number;
}) {
  const lbl = max ? `${label} · ${value.length}/${max}` : label;
  return (
    <label className="fl">
      <span className="lbl">{lbl}</span>
      {area
        ? <textarea className="in" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={{ minHeight: (rows || 3) * 22 + 20 }} />
        : <input className="in" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

function Tools({ i, n, onMove, onDel, min = 0, fixed }: { i: number; n: number; onMove: (to: number) => void; onDel: () => void; min?: number; fixed?: boolean }) {
  if (fixed) return null;
  return (
    <div className="tools">
      <button type="button" className="ic2" onClick={() => onMove(i - 1)} disabled={i === 0} aria-label="Subir">↑</button>
      <button type="button" className="ic2" onClick={() => onMove(i + 1)} disabled={i === n - 1} aria-label="Descer">↓</button>
      <button type="button" className="ic2" onClick={onDel} disabled={n <= min} aria-label="Remover">✕</button>
    </div>
  );
}

const move = <T,>(list: T[], from: number, to: number) => {
  if (to < 0 || to >= list.length) return list;
  const c = list.slice();
  const [x] = c.splice(from, 1);
  c.splice(to, 0, x);
  return c;
};
const without = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i);

/** Lista de textos curtos (opções de enquete, tópicos do flash). */
function Strings({ label, list, onChange, min, max, add = '+ opção', placeholder, note }: {
  label: string; list: string[]; onChange: (l: string[]) => void; min: number; max: number; add?: string; placeholder?: (i: number) => string; note?: string;
}) {
  return (
    <section className="panel pop">
      <span className="lbl">{label}</span>
      {list.map((o, i) => (
        <div key={i} className="optrow">
          <span className="d" style={{ width: 20, fontSize: 20, opacity: 0.5 }}>{i + 1}</span>
          <input className="in" value={o} placeholder={placeholder?.(i)} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`${label} ${i + 1}`} />
          <button type="button" className="ic2" onClick={() => onChange(without(list, i))} disabled={list.length <= min} aria-label="Remover">−</button>
        </div>
      ))}
      {list.length < max && <button type="button" className="btn" style={{ alignSelf: 'flex-start', height: 34 }} onClick={() => onChange([...list, ''])}>{add}</button>}
      {note && <p className="muted note">{note}</p>}
    </section>
  );
}

const Media_ = ({ slot, value, onChange, label, compact, ratio }: { slot: SlotKey; value: unknown; onChange: (v: MediaPick | Media) => void; label?: string; compact?: boolean; ratio?: [number, number] }) => (
  <MediaField slot={slot} label={label} compact={compact} ratio={ratio} value={value as Media}
    onChange={(v) => onChange(v || ph('photo', ((value as Media)?.label) || ''))} />
);

const NOTE_VOTE = '1 voto por aparelho, sem cadastro. O resultado aparece logo depois do voto.';

// ---------------------------------------------------------------- formatos

function Enquete({ d, set }: P) {
  const labels = arr<string>((d.data.poll as Rec)?.labels);
  return <Strings label="Opções da enquete" list={labels} min={2} max={6} onChange={(l) => set(['poll', 'labels'], l)} placeholder={(i) => ['Anos 2000', 'Anos 2010', 'Anos 2020'][i] || 'Opção'} note={NOTE_VOTE} />;
}

function Flash({ d, set }: P) {
  return <Strings label="Tópicos do flash" add="+ tópico" list={arr<string>(d.data.bullets)} min={1} max={5} onChange={(l) => set(['bullets'], l)} placeholder={(i) => ['Datas e cidades', 'Venda de ingressos', 'O que esperar'][i] || 'Tópico'} />;
}

function Side({ side, v, set, base, slot = 'versus' }: { side: 'a' | 'b'; v: Rec; set: SetFn; base: Path; slot?: SlotKey }) {
  return (
    <div className="sub">
      <span className="lbl">Lado {side.toUpperCase()}</span>
      <Txt label="Nome" value={s(v.name)} onChange={(x) => set([...base, side, 'name'], x)} placeholder={side === 'a' ? 'Daniel' : 'Luiz'} />
      <Txt label="Frase" value={s(v.line)} onChange={(x) => set([...base, side, 'line'], x)} placeholder="O argumento em uma linha" />
      <Media_ slot={slot} value={v.media} onChange={(m) => set([...base, side, 'media'], m)} compact />
    </div>
  );
}

function Versus({ d, set }: P) {
  return (
    <section className="panel pop">
      <span className="lbl">Lados do versus · o voto é tocar na foto</span>
      <div className="two">
        <Side side="a" v={(d.data.a as Rec) || {}} set={set} base={[]} />
        <Side side="b" v={(d.data.b as Rec) || {}} set={set} base={[]} />
      </div>
      <p className="muted note">{NOTE_VOTE}</p>
    </section>
  );
}

function Quiz({ d, set }: P) {
  const qs = arr(d.data.questions);
  const verdicts = arr<string>(d.data.verdicts);
  const setQs = (l: Rec[]) => {
    set(['questions'], l);
    const v = verdicts.slice(0, l.length + 1);
    while (v.length < l.length + 1) v.push('');
    set(['verdicts'], v);
  };
  return (
    <>
      <section className="panel pop">
        <span className="lbl">Perguntas · marque a resposta certa</span>
        {qs.map((q, i) => (
          <div key={i} className="sub">
            <div className="subhead"><span className="lbl">Pergunta {i + 1}</span><Tools i={i} n={qs.length} min={1} onMove={(to) => setQs(move(qs, i, to))} onDel={() => setQs(without(qs, i))} /></div>
            <Txt label="Pergunta" value={s(q.q)} onChange={(x) => set(['questions', i, 'q'], x)} />
            {arr<string>(q.o).map((o, j) => (
              <div key={j} className="optrow">
                <input type="radio" name={`c${i}`} checked={q.c === j} onChange={() => set(['questions', i, 'c'], j)} aria-label={`Resposta ${j + 1} é a certa`} />
                <input className="in" value={o} placeholder={`Resposta ${j + 1}`} onChange={(e) => set(['questions', i, 'o', j], e.target.value)} aria-label={`Resposta ${j + 1}`} />
              </div>
            ))}
            <Media_ slot="quiz" value={q.media} onChange={(m) => set(['questions', i, 'media'], m)} compact />
          </div>
        ))}
        {qs.length < 10 && <button type="button" className="btn" style={{ alignSelf: 'flex-start', height: 34 }} onClick={() => setQs([...qs, { q: '', o: ['', '', '', ''], c: 0, media: ph('photo', 'Imagem da pergunta') }])}>+ pergunta</button>}
      </section>
      <section className="panel pop">
        <span className="lbl">Resultado</span>
        <Media_ slot="quizResult" value={d.data.resultMedia} onChange={(m) => set(['resultMedia'], m)} label="Imagem do resultado" />
        {verdicts.map((v, i) => (
          <Txt key={i} label={`Com ${i} acerto${i === 1 ? '' : 's'}`} value={v} onChange={(x) => set(['verdicts', i], x)} />
        ))}
      </section>
    </>
  );
}

function Ranking({ d, set }: P) {
  const items = arr(d.data.items);
  return (
    <section className="panel pop">
      <span className="lbl">Itens do ranking · a comunidade vota no favorito</span>
      {items.map((it, i) => (
        <div key={i} className="sub row3">
          <span className="d" style={{ fontSize: 26, width: 24 }}>{i + 1}</span>
          <div className="grow">
            <div className="two">
              <Txt label="Música / título" value={s(it.title)} onChange={(x) => set(['items', i, 'title'], x)} />
              <Txt label="Artista" value={s(it.artist)} onChange={(x) => set(['items', i, 'artist'], x)} />
            </div>
            <Media_ slot="thumb" value={it.media} onChange={(m) => set(['items', i, 'media'], m)} compact />
          </div>
          <Tools i={i} n={items.length} min={3} onMove={(to) => set(['items'], move(items, i, to))} onDel={() => set(['items'], without(items, i))} />
        </div>
      ))}
      {items.length < 10 && <button type="button" className="btn" style={{ alignSelf: 'flex-start', height: 34 }} onClick={() => set(['items'], [...items, { title: '', artist: '', media: ph('photo', '') }])}>+ item</button>}
      <p className="muted note">{NOTE_VOTE}</p>
    </section>
  );
}

function Album({ d, set }: P) {
  return (
    <section className="panel pop">
      <span className="lbl">Crítica</span>
      <Txt label="Nota da crítica" value={s(d.data.scoreLabel)} onChange={(x) => set(['scoreLabel'], x)} placeholder="8,5" />
      <p className="muted note">Os leitores dão de 1 a 5 estrelas, sem cadastro.</p>
    </section>
  );
}

function Paredao({ d, set }: P) {
  const ops = arr(d.data.options);
  return (
    <section className="panel pop">
      <span className="lbl">Participantes no paredão · o voto é tocar na foto</span>
      <div className="cols">
        {ops.map((o, i) => (
          <div key={i} className="sub">
            <div className="subhead"><span className="lbl">{'ABCD'[i]}</span><Tools i={i} n={ops.length} min={2} onMove={(to) => set(['options'], move(ops, i, to))} onDel={() => set(['options'], without(ops, i))} /></div>
            <Txt label="Nome" value={s(o.name)} onChange={(x) => set(['options', i, 'name'], x)} />
            <Media_ slot="paredao" value={o.media} onChange={(m) => set(['options', i, 'media'], m)} compact />
          </div>
        ))}
      </div>
      {ops.length < 4 && <button type="button" className="btn" style={{ alignSelf: 'flex-start', height: 34 }} onClick={() => set(['options'], [...ops, { name: '', media: ph('photo', 'Foto') }])}>+ participante</button>}
      <Txt label="Aviso embaixo" value={s(d.data.note)} onChange={(x) => set(['note'], x)} area rows={2} />
    </section>
  );
}

function Radar({ d, set }: P) {
  const items = arr(d.data.items);
  return (
    <section className="panel pop">
      <span className="lbl">Indicações</span>
      {items.map((it, i) => (
        <div key={i} className="sub">
          <div className="subhead"><span className="lbl">Indicação {i + 1}</span><Tools i={i} n={items.length} min={1} onMove={(to) => set(['items'], move(items, i, to))} onDel={() => set(['items'], without(items, i))} /></div>
          <div className="two">
            <Txt label="Rótulo" value={s(it.label)} onChange={(x) => set(['items', i, 'label'], x)} placeholder="01 · Para ouvir" />
            <Txt label="Título" value={s(it.title)} onChange={(x) => set(['items', i, 'title'], x)} />
          </div>
          <Media_ slot="radar" value={it.media} onChange={(m) => set(['items', i, 'media'], m)} compact />
        </div>
      ))}
      {items.length < 5 && <button type="button" className="btn" style={{ alignSelf: 'flex-start', height: 34 }} onClick={() => set(['items'], [...items, { label: '', title: '', media: ph('photo', 'Capa') }])}>+ indicação</button>}
    </section>
  );
}

/** Link de post de rede social: diz na hora se o link foi reconhecido. */
function EmbedFields({ v, base, set }: { v: Rec; base: Path; set: SetFn }) {
  const url = s(v.url);
  const info = url.trim() ? parseEmbed(url) : null;
  return (
    <>
      <Txt label="Link do post" value={url} onChange={(x) => set([...base, 'url'], x.trim())} placeholder="https://x.com/… · instagram.com/p/… · tiktok.com/@…/video/…" />
      {url.trim()
        ? info ? <p className="ok note" role="status">✓ {info.name} reconhecido</p>
          : <p className="err note" role="alert">Link não reconhecido. Use o link completo do post (no TikTok, o que tem /video/ e o número).</p>
        : <p className="muted note">Aceita X (Twitter), Instagram (post e reels), TikTok, Threads, Spotify, Apple Music, YouTube e Vimeo.</p>}
      <Txt label="Legenda (opcional)" value={s(v.caption)} onChange={(x) => set([...base, 'caption'], x)} />
    </>
  );
}

const BLOCK_LABEL = Object.fromEntries(MATERIA_BLOCKS) as Record<BlockType, string>;

const SIZE_OPTS = [['full', 'Largura inteira'], ['medium', 'Média'], ['small', 'Pequena']] as const;
const CAROUSEL_RATIOS: [string, [number, number], string][] = [['4:5', [4, 5], 'Vertical 4:5'], ['1:1', [1, 1], 'Quadrada'], ['3:2', [3, 2], 'Horizontal 3:2'], ['16:9', [16, 9], 'Larga 16:9']];
const CAROUSEL_MAX = 12;

function SizeChips({ v, on }: { v: unknown; on: (x: string) => void }) {
  const cur = typeof v === 'string' ? v : 'full';
  return (
    <div className="fl">
      <span className="lbl">Tamanho no texto</span>
      <div className="chips">
        {SIZE_OPTS.map(([k, l]) => <button key={k} type="button" className={`chip${cur === k ? ' on' : ''}`} onClick={() => on(k)}>{l}</button>)}
      </div>
    </div>
  );
}

/** Carrossel: proporção única para todas as fotos, tamanho, e a lista (até 12) com legenda. */
function GalleryFields({ b, i, set }: { b: Rec; i: number; set: SetFn }) {
  const items = arr(b.items);
  const ratio = CAROUSEL_RATIOS.find((r) => r[0] === b.ratio) || CAROUSEL_RATIOS[0];
  const base: Path = ['body', i];
  return (
    <>
      <div className="fl">
        <span className="lbl">Formato das fotos (todas iguais)</span>
        <div className="chips">
          {CAROUSEL_RATIOS.map(([k, , l]) => <button key={k} type="button" className={`chip${ratio[0] === k ? ' on' : ''}`} onClick={() => set([...base, 'ratio'], k)}>{l}</button>)}
        </div>
        {items.some((x) => (x.media as Media | undefined)?.src) && <span className="muted note">Fotos já enviadas em outro formato aparecem cortadas no centro; use “Recortar de novo” para ajustar.</span>}
      </div>
      <SizeChips v={b.size} on={(x) => set([...base, 'size'], x)} />
      {items.map((it, j) => (
        <div key={j} className="sub">
          <div className="subhead">
            <span className="lbl">Foto {j + 1}</span>
            <Tools i={j} n={items.length} min={1} onMove={(to) => set([...base, 'items'], move(items, j, to))} onDel={() => set([...base, 'items'], without(items, j))} />
          </div>
          <Media_ slot="carousel" ratio={ratio[1]} value={it.media} onChange={(m) => set([...base, 'items', j, 'media'], m)} compact />
          <Txt label="Legenda (opcional)" value={s(it.caption)} onChange={(x) => set([...base, 'items', j, 'caption'], x)} max={200} />
        </div>
      ))}
      {items.length < CAROUSEL_MAX && (
        <button type="button" className="btn" style={{ height: 34, alignSelf: 'flex-start' }}
          onClick={() => set([...base, 'items'], [...items, { media: { kind: 'photo', label: `Foto ${items.length + 1}` }, caption: '' }])}>
          + foto ({items.length}/{CAROUSEL_MAX})
        </button>
      )}
    </>
  );
}

function Materia({ d, set }: P) {
  const body = arr(d.data.body);
  return (
    <section className="panel pop">
      <span className="lbl">Blocos da matéria</span>
      {body.map((b, i) => (
        <div key={i} className="sub" id={`parte-${i}`}>
          <div className="subhead">
            <span className="lbl">{i + 1} · {BLOCK_LABEL[b.type as BlockType]}</span>
            <Tools i={i} n={body.length} onMove={(to) => set(['body'], move(body, i, to))} onDel={() => set(['body'], without(body, i))} />
          </div>
          {b.type === 'p' && (
            <RichEditor label="Texto" rich={b.rich} text={s(b.text)} minRows={5}
              onChange={(r, t) => { set(['body', i, 'rich'], r); set(['body', i, 'text'], t); }} />
          )}
          {b.type === 'quote' && <Txt label="Citação" value={s(b.text)} onChange={(x) => set(['body', i, 'text'], x)} area rows={2} placeholder="“A frase que resume a matéria.”" />}
          {b.type === 'media' && (
            <>
              <Media_ slot="article" value={b.media} onChange={(m) => set(['body', i, 'media'], m)} />
              <SizeChips v={b.size} on={(x) => set(['body', i, 'size'], x)} />
            </>
          )}
          {b.type === 'gallery' && <GalleryFields b={b} i={i} set={set} />}
          {b.type === 'embed' && <EmbedFields v={(b.embed as Rec) || {}} base={['body', i, 'embed']} set={set} />}
          {b.type === 'termometro' && (
            <div className="two3">
              {arr<string>((b.poll as Rec)?.labels).map((l, j) => (
                <input key={j} className="in" value={l} onChange={(e) => set(['body', i, 'poll', 'labels', j], e.target.value)} aria-label={`Opção ${j + 1} do termômetro`} />
              ))}
            </div>
          )}
          {b.type === 'ad' && (
            <div className="chips">
              {(['article_mid', 'article_end'] as const).map((k) => (
                <button key={k} type="button" className={`chip${b.slot === k ? ' on' : ''}`} onClick={() => set(['body', i, 'slot'], k)}>{k === 'article_mid' ? 'Meio da matéria' : 'Fim da matéria'}</button>
              ))}
              <span className="muted note">O anúncio sai da campanha ativa em Publicidade.</span>
            </div>
          )}
        </div>
      ))}
      <div className="chips">
        {MATERIA_BLOCKS.map(([t, l]) => (
          <button key={t} type="button" className="btn" style={{ height: 34 }} onClick={() => set(['body'], [...body, materiaBlock(d.id, t)])}>+ {l.toLowerCase()}</button>
        ))}
      </div>
    </section>
  );
}

/** Reações de uma página do guide: liga/desliga e escolhe quais são (de 2 a 4). */
function ReactionsField({ v, on, rx, id }: { v: unknown; on: (r: Rec | undefined) => void; rx: string[]; id: string }) {
  const r = v && typeof v === 'object' ? (v as Rec) : undefined;
  const labels = arr<string>(r?.labels);
  const put = (l: string[]) => on({ ...r, labels: l });
  return (
    <div className="fl">
      <label className="check">
        <input type="checkbox" checked={!!r} onChange={(e) => on(e.target.checked ? { key: pollKey(id), labels: [...rx] } : undefined)} />
        Reações dos leitores{r ? '' : ` (${rx.join(' · ')})`}
      </label>
      {r && (
        <>
          <Strings label="Reações · de 2 a 4" list={labels} min={2} max={4} add="+ reação" onChange={put}
            note="Escreva o que quiser (emoji também). Depois que houver votos, trocar a ordem mistura as contagens." />
          {labels.length < 4 && (
            <div className="chips" aria-label="Sugestões de reação">
              {RX_SUGGEST.filter((x) => !labels.includes(x)).map((x) => (
                <button key={x} type="button" className="chip" style={{ height: 30, fontSize: 12 }} onClick={() => put([...labels.filter(Boolean), x].slice(0, 4))}>+ {x}</button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function GuidePageFields({ p, i, set, id, rx }: { p: Rec; i: number; set: SetFn; id: string; rx: string[] }) {
  const b: Path = ['pages', i];
  const t = p.type as GuidePageType;
  const media = (slot: SlotKey, label?: string) => <Media_ slot={slot} label={label} value={p.media} onChange={(m) => set([...b, 'media'], m)} />;
  const labelTitle = (
    <div className="two">
      <Txt label="Rótulo" value={s(p.label)} onChange={(x) => set([...b, 'label'], x)} placeholder={`0${i + 1} · Replay`} />
      <Txt label="Título" value={s(p.title)} onChange={(x) => set([...b, 'title'], x)} />
    </div>
  );
  const reactions = (
    <ReactionsField v={p.reactions} rx={rx} id={id} on={(r) => set([...b, 'reactions'], r)} />
  );
  switch (t) {
    case 'cover': return <>{media('guideCover', 'Capa do guide')}<p className="muted note">A contagem de capítulos aparece sozinha na capa.</p></>;
    case 'text': return (
      <>
        {labelTitle}
        <RichEditor label="Texto" rich={p.rich} text={s(p.text)} minRows={3}
          onChange={(r, t) => { set([...b, 'rich'], r); set([...b, 'text'], t); }} />
        {media('guideWide')}{reactions}
      </>
    );
    case 'data': return (
      <>
        {labelTitle}
        <DataBarsField bars={arr<Rec>(p.bars)} base={[...b, 'bars']} set={set} />
        <Txt label="Fonte" value={s(p.source)} onChange={(x) => set([...b, 'source'], x)} placeholder="Gráfico ilustrativo · fonte: …" />
        {media('guideData')}
      </>
    );
    case 'ad': return <p className="muted note">Espaço de publicidade entre capítulos (campanha ativa em Publicidade). Sem campanha, a página some.</p>;
    case 'poll': return (
      <>
        {labelTitle}
        {media('guideTall')}
        <Strings label="Opções" list={arr<string>((p.poll as Rec)?.labels)} min={2} max={4} onChange={(l) => set([...b, 'poll', 'labels'], l)} />
      </>
    );
    case 'truefalse': return (
      <>
        <div className="two">
          <Txt label="Rótulo" value={s(p.label)} onChange={(x) => set([...b, 'label'], x)} placeholder="Verdadeiro ou falso?" />
          <Txt label="Afirmação" value={s(p.title)} onChange={(x) => set([...b, 'title'], x)} placeholder="Ex.: A cantora já ganhou um Grammy." />
        </div>
        {media('guideWide')}
        <div className="fl">
          <span className="lbl">Resposta certa</span>
          <div className="chips">
            {([[null, 'Sem resposta (só opinião)'], [0, 'Verdadeiro'], [1, 'Falso']] as const).map(([v, l]) => (
              <button key={String(v)} type="button" className={`chip${(p.answer ?? null) === v ? ' on' : ''}`} onClick={() => set([...b, 'answer'], v)}>{l}</button>
            ))}
          </div>
        </div>
        {(p.answer === 0 || p.answer === 1) && <Txt label="Explicação (aparece depois do voto)" value={s(p.explain)} onChange={(x) => set([...b, 'explain'], x)} area rows={2} />}
      </>
    );
    case 'embed': return (
      <>
        {labelTitle}
        <EmbedFields v={(p.embed as Rec) || {}} base={[...b, 'embed']} set={set} />
      </>
    );
    case 'versus': return (
      <>
        {labelTitle}
        <div className="two">
          <Side side="a" v={(p.a as Rec) || {}} set={set} base={b} />
          <Side side="b" v={(p.b as Rec) || {}} set={set} base={b} />
        </div>
      </>
    );
    case 'opinion': return <>{<Txt label="Rótulo" value={s(p.label)} onChange={(x) => set([...b, 'label'], x)} placeholder={`0${i + 1} · Opinião`} />}<Txt label="Citação" value={s(p.quote)} onChange={(x) => set([...b, 'quote'], x)} area rows={2} />{media('guideTall')}{reactions}</>;
    case 'community': {
      const hl = (p.highlight as Rec) || {};
      return (
        <>
          {labelTitle}
          <label className="check">
            <input type="checkbox" checked={!!p.poll} onChange={(e) => set([...b, 'poll'], e.target.checked ? { key: pollKey(id), labels: ['Concordo', 'Em partes', 'Discordo'] } : undefined)} />
            Termômetro (Concordo · Em partes · Discordo)
          </label>
          <div className="two">
            <Txt label="Comentário em destaque · quem" value={s(hl.handle)} onChange={(x) => set([...b, 'highlight', 'handle'], x)} placeholder="@leitor · selecionado" />
            <Txt label="Comentário" value={s(hl.text)} onChange={(x) => set([...b, 'highlight', 'text'], x)} />
          </div>
        </>
      );
    }
  }
}

/** Faixa entre duas páginas: passar o mouse mostra um "+" que insere a página ali mesmo. */
function InsertHere({ onPick }: { onPick: (t: GuidePageType) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => { window.removeEventListener('pointerdown', close); window.removeEventListener('keydown', close); };
  }, [open]);
  return (
    <div ref={ref} className={`ins${open ? ' open' : ''}`}>
      <button type="button" aria-label="Inserir página aqui" aria-expanded={open} title="Inserir página aqui" onClick={() => setOpen((o) => !o)}>+</button>
      {open && (
        <div className="ins-menu" role="menu">
          {GUIDE_PAGES.map(([t, l]) => (
            <button key={t} type="button" role="menuitem" className="chip" onClick={() => { onPick(t); setOpen(false); }}>{l}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Guide({ d, set, cardPicker, reactions }: P) {
  const pages = arr(d.data.pages);
  const rx = reactions?.length ? reactions : REACTION_LABELS;
  const add = (t: GuidePageType) => guidePage(d.id, t, 'graphite', rx);
  const insert = (at: number, t: GuidePageType) => set(['pages'], [...pages.slice(0, at), add(t), ...pages.slice(at)]);
  const cardAuto = d.colorMode === 'auto';
  const photoOf = (p: Rec) => ((p.media as Media | undefined)?.color as string | undefined) || null;
  // a mesma regra do site (autoPageTones): com foto, a cor vem dela, a não ser que esteja fixa
  const autoOf = (p: Rec) => (p.toneAuto === undefined ? cardAuto : p.toneAuto !== false);
  const colorOf = (p: Rec) => {
    const c = photoOf(p);
    if (p.type === 'cover') return cardAuto && c ? c : draftTone(d).bg;
    return autoOf(p) && c ? c : toneOf(p.tone).bg;
  };
  return (
    <section className="panel pop">
      <span className="lbl">Páginas do guide · a cor de cada uma vem da foto dela</span>
      {pages.map((p, i) => (
        <div key={i} style={{ display: 'contents' }}>
        {i > 0 && <InsertHere onPick={(t) => insert(i, t)} />}
        <div className="sub" id={`parte-${i}`} style={{ boxShadow: `inset 4px 0 0 ${colorOf(p)}` }}>
          <div className="subhead">
            <span className="lbl">{i + 1} · {GUIDE_LABEL[p.type as GuidePageType]}</span>
            <div className="tools">
              {p.type === 'cover' ? cardPicker : p.type !== 'ad' && (
                <TonePicker compact label="Cor da página" value={s(p.tone) || 'graphite'} auto={autoOf(p)} photo={photoOf(p)}
                  onAuto={() => set(['pages', i, 'toneAuto'], true)}
                  onPick={(v) => { set(['pages', i, 'tone'], v); set(['pages', i, 'toneAuto'], !photoOf(p)); }} />
              )}
              {i > 0 && <Tools i={i - 1} n={pages.length - 1} min={0} onMove={(to) => set(['pages'], [pages[0], ...move(pages.slice(1), i - 1, to)])} onDel={() => set(['pages'], without(pages, i))} />}
            </div>
          </div>
          <GuidePageFields p={p} i={i} set={set} id={d.id} rx={rx} />
        </div>
        </div>
      ))}
      <div className="chips">
        {GUIDE_PAGES.map(([t, l]) => (
          <button key={t} type="button" className="btn" style={{ height: 34 }} onClick={() => set(['pages'], [...pages, add(t)])}>+ {l.toLowerCase()}</button>
        ))}
      </div>
    </section>
  );
}

const EDITORS: Record<Draft['format'], (p: P) => ReactNode> = {
  enquete: Enquete, flash: Flash, versus: Versus, quiz: Quiz, ranking: Ranking, album: Album,
  paredao: Paredao, radar: Radar, materia: Materia, guide: Guide,
};

export function FormatEditor(p: P) {
  const E = EDITORS[p.d.format];
  return <E {...p} />;
}

/** Itens da coluna "Estrutura" (studio.dc.html). */
export function structure(d: Draft): { t: string; items: { label: string; note?: string }[] } {
  if (d.format === 'guide') return { t: 'Páginas do guide', items: arr(d.data.pages).map((p, i) => ({ label: GUIDE_LABEL[p.type as GuidePageType], note: i === 0 ? 'destaque' : p.type === 'ad' ? 'automática' : '' })) };
  if (d.format === 'materia') return { t: 'Blocos da matéria', items: [{ label: 'Abertura com mídia', note: 'destaque' }, ...arr(d.data.body).map((b) => ({ label: BLOCK_LABEL[b.type as BlockType], note: b.type === 'ad' ? 'automática' : '' }))] };
  return { t: 'Estrutura', items: [{ label: 'Card único no feed', note: 'tudo em uma tela' }] };
}

const BARS_MAX = 8;
/** Barras do capítulo de dados: nome, valor de 0 a 100 (%) e, se quiser, o texto que aparece no lugar do %. */
function DataBarsField({ bars, base, set }: { bars: Rec[]; base: Path; set: SetFn }) {
  // capítulo antigo (só colunas, sem nome): vira lista com nome ao editar
  const list = bars.map((x) => ({ label: s(x.label), h: typeof x.h === 'number' ? x.h : 0, value: s(x.value) }));
  const put = (l: typeof list) => set(base, l);
  const num = (v: string) => { const n = Number(v.replace(',', '.')); return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n * 10) / 10)) : 0; };
  return (
    <div className="fl">
      <span className="lbl">Barras · de 1 a {BARS_MAX} · valor de 0 a 100%</span>
      {list.map((bar, j) => (
        <div key={j} className="sub" style={{ gap: 8 }}>
          <div className="subhead">
            <span className="lbl">Barra {j + 1}</span>
            <Tools i={j} n={list.length} min={1} onMove={(to) => put(move(list, j, to))} onDel={() => put(without(list, j))} />
          </div>
          <Txt label="Nome" value={bar.label} onChange={(x) => put(list.map((y, k) => (k === j ? { ...y, label: x } : y)))} placeholder="Meias felpudas (US$ 9,99 de US$ 20,99)" />
          <div className="two">
            <label className="fl"><span className="lbl">Valor · %</span>
              <input className="in" inputMode="decimal" value={String(bar.h).replace('.', ',')} onChange={(e) => put(list.map((y, k) => (k === j ? { ...y, h: num(e.target.value) } : y)))} />
            </label>
            <Txt label="Texto do valor (opcional)" value={bar.value} onChange={(x) => put(list.map((y, k) => (k === j ? { ...y, value: x.slice(0, 16) } : y)))} placeholder={`${String(bar.h).replace('.', ',')}%`} />
          </div>
        </div>
      ))}
      {list.length < BARS_MAX && (
        <button type="button" className="btn" style={{ alignSelf: 'flex-start', height: 34 }} onClick={() => put([...list, { label: '', h: 0, value: '' }])}>+ barra</button>
      )}
    </div>
  );
}
