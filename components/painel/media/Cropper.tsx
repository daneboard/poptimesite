'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SLOTS, ratioText, type SlotKey } from '@/lib/studio/slots';
import type { MediaPick } from '@/lib/studio/media-types';
import { exportCrop, exportOrig, loadImage, type Rect } from './crop';
import { usePainel } from './ctx';
import { PainelPortal } from './portal';

type Ratio = [number, number] | null;

const same = (a: number, b: number) => Math.abs(a - b) / b < 0.02;

/** Área visível (centralizada) de uma moldura W×H quando a tela mostra a proporção r. */
function visible(W: number, H: number, r: number) {
  return r < W / H ? { w: H * r, h: H } : { w: W, h: W / r };
}

/**
 * Recorte com proporção travada no espaço do app: arrastar para reposicionar, zoom pela
 * barra ou roda do mouse. Mostra o que aparece no celular e no computador (os cards cortam as
 * bordas conforme a tela). Ao confirmar, gera o recorte (nas larguras do espaço) e guarda
 * também o original reduzido, para recortar de novo depois sem perder a foto inteira.
 */
export function Cropper({ src, slot, alt = '', credit = '', audio, isOrig, initial, ratio: fixed, onDone, onCancel }: {
  src: string; slot: SlotKey; alt?: string; credit?: string;
  /** áudio que vai junto: a foto recortada vira a capa dele */
  audio?: File;
  /** `src` já é o original guardado (reenvia como está, sem reduzir de novo) */
  isOrig?: boolean;
  /** recorte anterior (px de `src`): abre na mesma posição */
  initial?: Rect;
  /** proporção imposta por quem usa (ex.: todas as fotos de um carrossel iguais) */
  ratio?: [number, number];
  onDone: (m: MediaPick) => void; onCancel: () => void;
}) {
  const { k } = usePainel();
  const spec = SLOTS[slot];
  const startRatio = (): Ratio => {
    if (fixed) return fixed;
    if (initial && spec.alt) return spec.alt.find((r) => r && same(r[0] / r[1], initial.sw / initial.sh)) || spec.ratio;
    return spec.ratio;
  };
  const [ratio, setRatio] = useState<Ratio>(startRatio);
  const restored = useRef(false);
  const initialRef = useRef(initial);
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
    // reabrir: volta para o recorte anterior (se a proporção for a mesma)
    const initial = initialRef.current;
    if (initial && !restored.current && same(W / H, initial.sw / initial.sh)) {
      restored.current = true;
      const zi = Math.min(5, Math.max(1, W / initial.sw / s));
      const si = s * zi;
      setZ(zi);
      setPos({
        x: Math.min(0, Math.max(W - img.naturalWidth * si, -initial.sx * si)),
        y: Math.min(0, Math.max(H - img.naturalHeight * si, -initial.sy * si)),
      });
      return;
    }
    restored.current = true;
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

  // o que aparece de fato no app (os cards cortam as bordas conforme a tela)
  const R = box.W / box.H;
  const vs: { key: 'm' | 'd'; label: string; r: number | null }[] = spec.view && !fixed
    ? [{ key: 'm', label: 'Celular', r: spec.view.mobile }, { key: 'd', label: 'Computador', r: spec.view.desktop }]
    : [];
  const views = vs.flatMap((v) => (v.r && !same(v.r, R) ? [{ key: v.key, label: v.label, ...visible(box.W, box.H, v.r) }] : []));
  const viewNote = !spec.view || fixed
    ? 'A imagem aparece inteira, exatamente como recortada.'
    : views.length
      ? `As linhas mostram o que aparece no ${views.map((v) => v.label.toLowerCase()).join(' e no ')}: o resto do recorte só aparece em telas maiores. Deixe o principal dentro das linhas.`
      : 'Nesta proporção, a imagem aparece inteira no celular e no computador.';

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
      // original para recortar de novo: o próprio (se já é o guardado) ou reduzido a 2400 px
      const orig = isOrig
        ? { blob: await fetch(src).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('Não foi possível ler o original.')))), scale: 1 }
        : await exportOrig(img);
      const f2 = (v: number) => Math.round(v * orig.scale * 100) / 100;
      const kb = Math.round((out.files.reduce((a, f) => a + f.blob.size, 0) + orig.blob.size) / 1024);
      setBusy(audio ? `Enviando ${((kb * 1024 + audio.size) / 1048576).toFixed(1)} MB…` : `Enviando ${kb} KB…`);
      const form = new FormData();
      form.set('meta', JSON.stringify({
        width: out.width, height: out.height, color: out.color, thumb: out.thumb, alt, credit, kind: audio ? 'audio' : 'photo',
        rect: [rect.sx, rect.sy, rect.sw, rect.sh].map(f2).join(','),
      }));
      for (const f of out.files) form.append(`f${f.w}`, f.blob, `f${f.w}`);
      form.append('orig', orig.blob, 'orig');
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
              {spec.where} · proporção {ratioText(ratio)} · ideal {want} px de largura. A foto inteira fica guardada para recortar de novo depois.
            </p>
          </div>
          {spec.alt && !fixed && (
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
            {views.map((v) => (
              <div key={v.key} className={`crop-view ${v.key}`} aria-hidden="true" style={{ width: v.w, height: v.h, left: (box.W - v.w) / 2, top: (box.H - v.h) / 2 }}>
                <span>{v.label}</span>
              </div>
            ))}
          </div>
          {viewNote && <p className="muted crop-note">{viewNote}</p>}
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
