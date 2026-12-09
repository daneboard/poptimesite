'use client';
import { useEffect, useRef, useState } from 'react';
import type { Media } from '@/lib/content/types';
import { SLOTS, ratioText, recommendedSize, type SlotKey } from '@/lib/studio/slots';
import { isPick, pickFromGallery, type MediaPick } from '@/lib/studio/media-types';
import { atualizarMidia } from '@/app/(painel)/[slug]/midia-actions';
import { Cropper } from './Cropper';
import { Gallery } from './Gallery';
import { usePainel } from './ctx';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';
const MAX_SOURCE = 40 * 1024 * 1024;

/**
 * Campo de mídia de um espaço do app: envia (com recorte obrigatório na proporção certa),
 * reaproveita da galeria, recorta de novo, edita crédito e texto alternativo.
 */
export function MediaField({ slot, value, onChange, label, compact }: {
  slot: SlotKey; value?: Media | MediaPick; onChange: (v: MediaPick | undefined) => void; label?: string; compact?: boolean;
}) {
  const { k } = usePainel();
  const spec = SLOTS[slot];
  const pick = isPick(value) ? value : undefined;
  const [crop, setCrop] = useState<{ src: string; alt?: string; credit?: string; revoke?: boolean } | null>(null);
  const [gallery, setGallery] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (crop?.revoke) URL.revokeObjectURL(crop.src); }, [crop]);

  function openFile(f: File | undefined) {
    setError('');
    if (!f) return;
    if (f.type === 'image/gif' || f.type.startsWith('video/')) { setError('GIF e vídeo entram na próxima etapa. Por enquanto: JPG, PNG ou WebP.'); return; }
    if (!ACCEPT.split(',').includes(f.type)) { setError('Formato não aceito. Use JPG, PNG ou WebP.'); return; }
    if (f.size > MAX_SOURCE) { setError('Arquivo acima de 40 MB.'); return; }
    setCrop({ src: URL.createObjectURL(f), alt: pick?.alt, credit: pick?.credit, revoke: true });
  }

  const save = (patch: Partial<MediaPick>) => {
    if (!pick) return;
    const next = { ...pick, ...patch };
    onChange(next);
    return next;
  };
  const persist = (next?: MediaPick) => { if (next) atualizarMidia(k, next.$media, next.alt || '', next.credit || '').then((r) => r.error && setError(r.error)); };

  const ar = spec.ratio ? `${spec.ratio[0]} / ${spec.ratio[1]}` : pick?.w && pick?.h ? `${pick.w} / ${pick.h}` : '16 / 9';
  const hint = `${spec.ratio ? 'Recomendado' : 'Largura ideal'}: ${recommendedSize(spec)}${spec.ratio ? ` (${ratioText(spec.ratio)})` : ''} · JPG, PNG ou WebP`;

  return (
    <div className={`mf${compact ? ' compact' : ''}`}>
      {label && <span className="lbl">{label}</span>}
      {pick?.src ? (
        <div className="mf-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pick.src} alt={pick.alt || ''} className="mf-img" style={{ aspectRatio: ar, background: pick.color || '#ECE9E6' }} />
          <div className="mf-side">
            <div className="hrow" style={{ gap: 6 }}>
              <button type="button" className="chip" onClick={() => fileRef.current?.click()}>Trocar</button>
              <button type="button" className="chip" onClick={() => setCrop({ src: pick.src!, alt: pick.alt, credit: pick.credit })}>Recortar de novo</button>
              <button type="button" className="chip" onClick={() => setGallery(true)}>Galeria</button>
              <button type="button" className="chip" onClick={() => onChange(undefined)}>Remover</button>
            </div>
            <input className="in" placeholder="Crédito (ex.: Foto: Agência)" value={pick.credit || ''} maxLength={120}
              onChange={(e) => save({ credit: e.target.value })} onBlur={() => persist(pick)} aria-label="Crédito" />
            <input className="in" placeholder="Texto alternativo (o que aparece na imagem)" value={pick.alt || ''} maxLength={300}
              onChange={(e) => save({ alt: e.target.value })} onBlur={() => persist(pick)} aria-label="Texto alternativo" />
          </div>
        </div>
      ) : (
        <div
          className={`drop${drag ? ' over' : ''}`}
          style={compact ? undefined : { aspectRatio: 'auto' }}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); openFile(e.dataTransfer.files[0]); }}
        >
          <button type="button" className="drop-main" onClick={() => fileRef.current?.click()}>
            <b>{compact ? 'Enviar foto' : 'Arraste a foto aqui ou clique para enviar'}</b>
            <span className="muted">{hint}</span>
          </button>
          <button type="button" className="chip" onClick={() => setGallery(true)}>Escolher da galeria</button>
        </div>
      )}
      <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <div className="err" role="alert">{error}</div>}
      {crop && (
        <Cropper src={crop.src} slot={slot} alt={crop.alt} credit={crop.credit}
          onCancel={() => setCrop(null)} onDone={(m) => { setCrop(null); onChange(m); }} />
      )}
      {gallery && (
        <Gallery slot={slot} onClose={() => setGallery(false)}
          onUse={(g) => { setGallery(false); onChange(pickFromGallery(g)); }}
          onRecrop={(g) => { setGallery(false); setCrop({ src: g.src, alt: g.alt, credit: g.credit || '' }); }} />
      )}
    </div>
  );
}
