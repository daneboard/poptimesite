'use client';
import { useEffect, useState, useTransition } from 'react';
import { SLOTS, type SlotKey } from '@/lib/studio/slots';
import type { GalleryItem } from '@/lib/studio/media-types';
import { apagarMidia, buscarMidia } from '@/app/(painel)/[slug]/midia-actions';
import { usePainel } from './ctx';
import { PainelPortal } from './portal';

/**
 * Galeria de imagens já enviadas: reaproveita em vez de subir de novo.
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
  const [pending, start] = useTransition();
  const spec = SLOTS[slot];

  useEffect(() => {
    const t = setTimeout(() => start(async () => { setItems(await buscarMidia(k, q)); }), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [k, q]);

  const ratioOff = (g: GalleryItem) => {
    if (!spec.ratio || !g.w || !g.h) return false;
    return Math.abs(g.w / g.h - spec.ratio[0] / spec.ratio[1]) / (spec.ratio[0] / spec.ratio[1]) > 0.03;
  };

  async function remove(g: GalleryItem) {
    if (!confirm('Apagar esta imagem de vez? Ela sai do armazenamento.')) return;
    const r = await apagarMidia(k, g.id);
    if (r.error) { setMsg(r.error); return; }
    setItems((l) => (l || []).filter((x) => x.id !== g.id));
    setSel(null);
  }

  return (
    <PainelPortal>
      <div className="modal-bg" role="dialog" aria-modal="true" aria-label="Galeria de imagens" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <div className="modal" style={{ width: 860 }}>
          <div className="hrow" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <h2 className="d" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>Galeria</h2>
              <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>Reaproveite uma imagem já enviada. Busque por qualquer palavra do post onde ela aparece.</p>
            </div>
            <button type="button" className="ic" onClick={onClose} aria-label="Fechar">✕</button>
          </div>
          <input className="input" type="search" autoFocus placeholder="Buscar: título, artista, palavra-chave, crédito…" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); setMsg(''); }} aria-label="Buscar na galeria" />
          <div className="gal" aria-busy={pending}>
            {items?.map((g) => (
              <button key={g.id} type="button" className={`gal-it${sel?.id === g.id ? ' on' : ''}`} onClick={() => { setSel(g); setMsg(''); }}
                aria-pressed={sel?.id === g.id} title={g.usedIn[0] || g.alt || 'Sem uso'}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.src} alt={g.alt} loading="lazy" style={{ background: g.color || '#ECE9E6' }} />
                <span>{g.usedIn[0] || g.alt || 'sem post'}</span>
              </button>
            ))}
            {items && !items.length && !pending && <p className="muted" style={{ gridColumn: '1/-1', margin: '24px 0', textAlign: 'center' }}>{q ? 'Nada encontrado com esse termo.' : 'Nenhuma imagem enviada ainda.'}</p>}
            {!items && <p className="muted" style={{ gridColumn: '1/-1', margin: '24px 0', textAlign: 'center' }}>Carregando…</p>}
          </div>
          {sel && (
            <div className="panel" style={{ background: '#F4F3F1', padding: 14, gap: 8 }}>
              <div style={{ fontSize: 13 }}>
                <b>{sel.w}×{sel.h} px</b>{sel.credit ? ` · ${sel.credit}` : ''}
                <div className="muted">{sel.usedIn.length ? `Usada em: ${sel.usedIn.slice(0, 4).join(' · ')}${sel.usedIn.length > 4 ? '…' : ''}` : 'Ainda não está em nenhum post.'}</div>
                {ratioOff(sel) && <div style={{ color: '#8A1230', fontWeight: 600, marginTop: 4 }}>Proporção diferente deste espaço: o app corta as bordas. Para escolher o corte, use “Recortar para este espaço”.</div>}
              </div>
              {msg && <div className="err" role="alert">{msg}</div>}
              <div className="hrow" style={{ justifyContent: 'flex-end' }}>
                {role !== 'colunista' && !sel.usedIn.length && <button type="button" className="btn soft" onClick={() => remove(sel)}>Apagar</button>}
                <button type="button" className="btn soft" onClick={() => onRecrop(sel)}>Recortar para este espaço</button>
                <button type="button" className="btn ink" onClick={() => onUse(sel)}>Usar esta</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </PainelPortal>
  );
}
