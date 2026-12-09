'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SLOTS, ratioText, type SlotKey } from '@/lib/studio/slots';
import type { MediaPick } from '@/lib/studio/media-types';
import { exportCrop, loadImage } from './crop';
import { usePainel } from './ctx';
import { PainelPortal } from './portal';

type Ratio = [number, number] | null;

/**
 * Recorte com proporção travada no espaço do app: arrastar para reposicionar, zoom pela
 * barra ou roda do mouse. Ao confirmar, gera só o recorte (nas larguras do espaço) e envia.
 */
export function Cropper({ src, slot, alt = '', credit = '', audio, onDone, onCancel }: {
  src: string; slot: SlotKey; alt?: string; credit?: string;
  /** áudio que vai junto: a foto recortada vira a capa dele */
  audio?: File;
  onDone: (m: MediaPick) => void; onCancel: () => void;
}) {
  const { k } = usePainel();
  const spec = SLOTS[slot];
  const [ratio, setRatio] = useState<Ratio>(spec.ratio);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [box, setBox] = useState({ W: 400, H: 500 });
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    loadImage(src).then((i) => live && setImg(i), (e) => live && setError(e.message));
    return () => { live = false; };
  }, [src]);

  // tamanho da moldura na tela, na proporção escolhida
  useEffect(() => {
    if (!img) return;
    const [a, b] = ratio || [img.naturalWidth, img.naturalHeight];
    const maxW = Math.min(560, window.innerWidth - 64), maxH = Math.min(520, window.innerHeight * 0.52);
    let W = maxW, H = (maxW * b) / a;
    if (H > maxH) { H = maxH; W = (maxH * a) / b; }
    W = Math.round(W); H = Math.round(H);
    setBox({ W, H });
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    setZ(1);
    setPos({ x: (W - img.naturalWidth * s) / 2, y: (H - img.naturalHeight * s) / 2 });
  }, [img, ratio]);

  const base = img ? Math.max(box.W / img.naturalWidth, box.H / img.naturalHeight) : 1;
  const s = base * z;
  const clamp = useCallback((x: number, y: number, sc: number) => {
    if (!img) return { x, y };
    return {
      x: Math.min(0, Math.max(box.W - img.naturalWidth * sc, x)),
      y: Math.min(0, Math.max(box.H - img.naturalHeight * sc, y)),
    };
  }, [img, box]);

  const zoomTo = useCallback((nz: number, px = box.W / 2, py = box.H / 2) => {
    const cz = Math.min(5, Math.max(1, nz));
    const ns = base * cz;
    setPos((p) => clamp(px - ((px - p.x) * ns) / s, py - ((py - p.y) * ns) / s, ns));
    setZ(cz);
  }, [base, s, box, clamp]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomTo(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [z, zoomTo]);

  const rect = img ? { sx: -pos.x / s, sy: -pos.y / s, sw: box.W / s, sh: box.H / s } : null;
  const want = spec.widths[spec.widths.length - 1];
  const outW = rect ? Math.min(want, Math.floor(rect.sw)) : 0;
  const outH = rect ? Math.round((outW * rect.sh) / rect.sw) : 0;
  const lowRes = !!rect && rect.sw < want * 0.75;

  async function confirm() {
    if (!img || !rect) return;
    setError(''); setBusy('Gerando o recorte…');
    try {
      const out = await exportCrop(img, rect, spec.widths);
      const kb = Math.round(out.files.reduce((a, f) => a + f.blob.size, 0) / 1024);
      setBusy(audio ? `Enviando ${((kb * 1024 + audio.size) / 1048576).toFixed(1)} MB…` : `Enviando ${kb} KB…`);
      const form = new FormData();
      form.set('meta', JSON.stringify({ width: out.width, height: out.height, color: out.color, thumb: out.thumb, alt, credit, kind: audio ? 'audio' : 'photo' }));
      for (const f of out.files) form.append(`f${f.w}`, f.blob, `f${f.w}`);
      if (audio) form.append('main', audio, 'main');
      const res = await fetch(`/${k}/api/midia`, { method: 'POST', body: form });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Não foi possível enviar.');
      onDone(data as unknown as MediaPick);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar.');
      setBusy('');
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 20 : 4;
    const d = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (d) { e.preventDefault(); setPos((p) => clamp(p.x + d[0], p.y + d[1], s)); }
    if (e.key === '+' || e.key === '=') zoomTo(z * 1.1);
    if (e.key === '-') zoomTo(z / 1.1);
  };

  return (
    <PainelPortal>
      <div className="modal-bg" role="dialog" aria-modal="true" aria-label="Recortar imagem" onKeyDown={(e) => e.key === 'Escape' && !busy && onCancel()}>
        <div className="modal" style={{ width: Math.max(box.W, 360) + 48 }}>
          <div>
            <h2 className="d" style={{ margin: 0, fontSize: 28, lineHeight: 1 }}>{audio ? 'Capa do áudio' : 'Recortar imagem'}</h2>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
              {spec.where} · proporção {ratioText(ratio)} · ideal {want} px de largura. Só o recorte é salvo.
            </p>
          </div>
          {spec.alt && (
            <div className="hrow" role="group" aria-label="Proporção">
              {spec.alt.map((r) => (
                <button key={ratioText(r)} type="button" className={`chip${ratioText(r) === ratioText(ratio) ? ' on' : ''}`} onClick={() => setRatio(r)}>
                  {ratioText(r)}
                </button>
              ))}
            </div>
          )}
          <div
            ref={frameRef}
            className="crop-frame"
            tabIndex={0}
            aria-label="Área do recorte: arraste para reposicionar, setas movem, + e − dão zoom"
            style={{ width: box.W, height: box.H }}
            onKeyDown={onKey}
            onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, ...pos }; }}
            onPointerMove={(e) => { const d = drag.current; if (d) setPos(clamp(d.x + e.clientX - d.px, d.y + e.clientY - d.py, s)); }}
            onPointerUp={() => { drag.current = null; }}
            onPointerCancel={() => { drag.current = null; }}
          >
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" draggable={false} style={{ position: 'absolute', left: pos.x, top: pos.y, width: img.naturalWidth * s, height: img.naturalHeight * s, maxWidth: 'none' }} />
            ) : !error ? <span className="muted" style={{ margin: 'auto' }}>Abrindo…</span> : null}
            <div className="crop-grid" aria-hidden="true" />
          </div>
          <label className="hrow" style={{ gap: 10, fontSize: 13, fontWeight: 600 }}>
            Zoom
            <input type="range" min={1} max={5} step={0.01} value={z} onChange={(e) => zoomTo(Number(e.target.value))} style={{ flex: 1 }} aria-label="Zoom" />
          </label>
          {img && (
            <div className={lowRes ? 'err' : 'ok'} role="status">
              {lowRes
                ? `Foto pequena para este espaço: o recorte sai com ${outW}×${outH} px (o ideal é ${want} px de largura). Pode ficar borrada; tire o zoom ou use uma foto maior.`
                : `Recorte final: ${outW}×${outH} px.`}
            </div>
          )}
          {error && <div className="err" role="alert">{error}</div>}
          <div className="hrow" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn soft" onClick={onCancel} disabled={!!busy}>Cancelar</button>
            <button type="button" className="btn ink" onClick={confirm} disabled={!img || !!busy}>{busy || 'Usar recorte'}</button>
          </div>
        </div>
      </div>
    </PainelPortal>
  );
}
