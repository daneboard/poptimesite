'use client';
import { useEffect, useState } from 'react';
import { SLOTS, type SlotKey } from '@/lib/studio/slots';
import type { GalleryItem } from '@/lib/studio/media-types';
import { apagarMidia, buscarMidia } from '@/app/(painel)/[slug]/midia-actions';
import { usePainel } from './ctx';
import { PainelPortal } from './portal';
import { actionFailed } from '../stale';

/**
 * Galeria de imagens, GIFs, vídeos e áudios já enviados: reaproveita em vez de subir de novo.
 * Só aparece o que o espaço aceita (ex.: vídeo não entra na foto do autor).
 * A busca acha a imagem pelo texto de qualquer post em que ela está (título, chapéu,
 * linha fina, palavras-chave, opções, perguntas…) e pelo alt/crédito.
 */
export function Gallery({ slot, onUse, onRecrop, onClose }: {
  slot: SlotKey; onUse: (g: GalleryItem) => void; onRecrop: (g: GalleryItem) => void; onClose: () => void;
}) {
  const { k, role } = usePainel();
  const [q, setQ] = useState('');
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [sel, setSel] = useState<GalleryItem | null>(null);
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState(true);
  const spec = SLOTS[slot];
  const kinds = new Set<string>(['photo', ...(spec.rich || [])]);
  const [only, setOnly] = useState<string>('all');
  const shown = items?.filter((g) => kinds.has(g.kind) && (!g.youtube || kinds.has('youtube')) && (only === 'all' || g.kind === only));
  const isRich = (g: GalleryItem) => g.kind === 'gif' || g.kind === 'video' || g.kind === 'audio';

  useEffect(() => {
    // sem useTransition: um erro dentro de transição derruba a página toda (e o que estava sendo editado)
    let live = true;
    const t = setTimeout(async () => {
      setPending(true);
      try {
        const r = await buscarMidia(k, q);
        if (live) setItems(r);
      } catch {
        if (live) { setItems((x) => x || []); setMsg(actionFailed()); }
      } finally {
        if (live) setPending(false);
      }
    }, q ? 250 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [k, q]);

  const ratioOff = (g: GalleryItem) => {
    if (!spec.ratio || !g.w || !g.h) return false;
    return Math.abs(g.w / g.h - spec.ratio[0] / spec.ratio[1]) / (spec.ratio[0] / spec.ratio[1]) > 0.03;
  };

  async function remove(g: GalleryItem) {
    if (!confirm(`Apagar ${g.kind === 'photo' ? 'esta imagem' : 'este arquivo'} de vez? Sai do armazenamento.`)) return;
    let r: { error?: string };
    try { r = await apagarMidia(k, g.id); } catch { setMsg(actionFailed()); return; }
    if (r.error) { setMsg(r.error); return; }
    setItems((l) => (l || []).filter((x) => x.id !== g.id));
    setSel(null);
  }

  return (
    <PainelPortal>
      <div className="modal-bg" role="dialog" aria-modal="true" aria-label="Galeria de mídia" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <div className="modal" style={{ width: 860 }}>
          <div className="hrow" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <h2 className="d" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>Galeria</h2>
              <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>Reaproveite {kinds.size > 1 ? 'fotos, GIFs, vídeos e áudios' : 'uma imagem'} já enviados. Busque por qualquer palavra do post onde aparecem.</p>
            </div>
            <button type="button" className="ic" onClick={onClose} aria-label="Fechar">✕</button>
          </div>
          <input className="input" type="search" autoFocus placeholder="Buscar: título, artista, palavra-chave, crédito…" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); setMsg(''); }} aria-label="Buscar na galeria" />
          {kinds.size > 1 && (
            <div className="hrow" style={{ gap: 6 }}>
              {[['all', 'Tudo'], ['photo', 'Fotos'], ['gif', 'GIFs'], ['video', 'Vídeos'], ['audio', 'Áudios']].filter(([x]) => x === 'all' || kinds.has(x)).map(([x, l]) => (
                <button key={x} type="button" className={`chip${only === x ? ' on' : ''}`} aria-pressed={only === x} onClick={() => { setOnly(x); setSel(null); }}>{l}</button>
              ))}
            </div>
          )}
          <div className="gal" aria-busy={pending}>
            {shown?.map((g) => (
              <button key={g.id} type="button" className={`gal-it${sel?.id === g.id ? ' on' : ''}`} onClick={() => { setSel(g); setMsg(''); }}
                aria-pressed={sel?.id === g.id} title={g.usedIn[0] || g.alt || 'Sem uso'}>
                <i className="gal-pv">
                  {g.video
                    ? <video src={g.video + '#t=0.1'} poster={g.poster} muted playsInline preload="metadata" style={{ background: g.color || '#ECE9E6' }} />
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src={g.src} alt={g.alt} loading="lazy" style={{ background: g.color || '#ECE9E6' }} />}
                  {isRich(g) && <b className="mf-kind">{g.youtube ? 'YouTube' : g.kind === 'gif' ? 'GIF' : g.kind === 'video' ? 'Vídeo' : 'Áudio'}</b>}
                </i>
                <span>{g.usedIn[0] || g.alt || 'sem post'}</span>
              </button>
            ))}
            {shown && !shown.length && !pending && <p className="muted" style={{ gridColumn: '1/-1', margin: '24px 0', textAlign: 'center' }}>{q ? 'Nada encontrado com esse termo.' : only === 'all' ? 'Nada enviado ainda.' : 'Nada deste tipo ainda.'}</p>}
            {!items && <p className="muted" style={{ gridColumn: '1/-1', margin: '24px 0', textAlign: 'center' }}>Carregando…</p>}
          </div>
          {msg && !sel && <div className="err" role="alert">{msg}</div>}
          {sel && (
            <div className="panel" style={{ background: '#F4F3F1', padding: 14, gap: 8 }}>
              <div style={{ fontSize: 13 }}>
                <b>{sel.kind === 'photo' ? '' : (sel.youtube ? 'YouTube' : sel.kind === 'gif' ? 'GIF' : sel.kind === 'video' ? 'Vídeo' : 'Áudio') + ' · '}{sel.w}×{sel.h} px</b>{sel.credit ? ` · ${sel.credit}` : ''}
                {sel.video && <video src={sel.video} poster={sel.poster} muted loop playsInline autoPlay controls style={{ display: 'block', width: '100%', maxHeight: 220, borderRadius: 12, marginTop: 8, background: '#121014' }} />}
                {sel.audio && <audio src={sel.audio} controls preload="none" style={{ display: 'block', width: '100%', marginTop: 8 }} />}
                <div className="muted">{sel.usedIn.length ? `Usada em: ${sel.usedIn.slice(0, 4).join(' · ')}${sel.usedIn.length > 4 ? '…' : ''}` : 'Ainda não está em nenhum post.'}</div>
                {ratioOff(sel) && <div style={{ color: '#8A1230', fontWeight: 600, marginTop: 4 }}>{isRich(sel) && sel.kind !== 'audio' ? 'Proporção diferente deste espaço: o app corta as bordas (GIF e vídeo não têm recorte).' : 'Proporção diferente deste espaço: o app corta as bordas. Para escolher o corte, use “Recortar para este espaço”.'}</div>}
              </div>
              {msg && <div className="err" role="alert">{msg}</div>}
              <div className="hrow" style={{ justifyContent: 'flex-end' }}>
                {role !== 'colunista' && !sel.usedIn.length && <button type="button" className="btn soft" onClick={() => remove(sel)}>Apagar</button>}
                {!isRich(sel) && <button type="button" className="btn soft" onClick={() => onRecrop(sel)}>Recortar para este espaço</button>}
                <button type="button" className="btn ink" onClick={() => onUse(sel)}>Usar esta</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </PainelPortal>
  );
}
