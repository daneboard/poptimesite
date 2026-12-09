/** Recorte e compressão no navegador: só o resultado sai do computador de quem envia. */

export interface Rect { sx: number; sy: number; sw: number; sh: number }
export interface CropOutput { files: { w: number; blob: Blob }[]; width: number; height: number; color: string; thumb: string }

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error('Não foi possível abrir a imagem.'));
    img.src = src;
  });
}

/** Redimensiona em passos de no máximo 2× (evita serrilhado ao reduzir muito de uma vez). */
function draw(src: CanvasImageSource, r: Rect, w: number, h: number): HTMLCanvasElement {
  let cur: CanvasImageSource = src;
  let { sx, sy, sw, sh } = r;
  while (sw / 2 > w * 1.01) {
    const c = document.createElement('canvas');
    c.width = Math.round(sw / 2); c.height = Math.round(sh / 2);
    const x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.drawImage(cur, sx, sy, sw, sh, 0, 0, c.width, c.height);
    cur = c; sx = 0; sy = 0; sw = c.width; sh = c.height;
  }
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const x = out.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.fillStyle = '#FFFFFF'; // PNG com transparência vira fundo branco (JPEG/WebP sem alfa)
  x.fillRect(0, 0, w, h);
  x.drawImage(cur, sx, sy, sw, sh, 0, 0, w, h);
  return out;
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((ok) => c.toBlob(ok, type, q));

/** Cor dominante (para a cor automática do bloco): maior grupo de cores, pesado pela saturação. */
function dominant(c: HTMLCanvasElement): string {
  const s = document.createElement('canvas');
  s.width = 32; s.height = 32;
  const x = s.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(c, 0, 0, 32, 32);
  const d = x.getImageData(0, 0, 32, 32).data;
  const buckets = new Map<number, { n: number; w: number; r: number; g: number; b: number }>();
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const sat = max ? (max - min) / max : 0;
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const e = buckets.get(k) || { n: 0, w: 0, r: 0, g: 0, b: 0 };
    e.n++; e.w += 0.35 + sat; e.r += r; e.g += g; e.b += b;
    buckets.set(k, e);
  }
  let best = { n: 1, w: 0, r: 128, g: 128, b: 128 };
  for (const e of buckets.values()) if (e.w > best.w) best = e;
  const hex = (v: number) => Math.round(v / best.n).toString(16).padStart(2, '0');
  return ('#' + hex(best.r) + hex(best.g) + hex(best.b)).toUpperCase();
}

let webp: Promise<boolean> | null = null;
/** Safari antigo não gera WebP no canvas (devolve PNG): aí sai JPEG. */
function webpSupported() {
  if (!webp) {
    const c = document.createElement('canvas');
    c.width = c.height = 2;
    webp = toBlob(c, 'image/webp', 0.8).then((b) => b?.type === 'image/webp');
  }
  return webp;
}

/**
 * Gera as larguras pedidas (sem ampliar além do recorte), em WebP (ou JPEG se o navegador
 * não gera WebP), mais a cor dominante e uma miniatura minúscula para o carregamento.
 */
export async function exportCrop(img: CanvasImageSource, r: Rect, widths: number[]): Promise<CropOutput> {
  const maxW = Math.max(16, Math.floor(r.sw));
  const ws = [...new Set(widths.map((w) => Math.min(w, maxW)))].sort((a, b) => a - b);
  const ratio = r.sh / r.sw;
  const type = (await webpSupported()) ? 'image/webp' : 'image/jpeg';
  const files: { w: number; blob: Blob }[] = [];
  let big: HTMLCanvasElement | null = null;
  for (const w of ws) {
    const c = draw(img, r, w, Math.max(1, Math.round(w * ratio)));
    const b = await toBlob(c, type, type === 'image/webp' ? 0.82 : 0.85);
    if (!b || b.type !== type) throw new Error('Não foi possível gerar a imagem.');
    files.push({ w, blob: b });
    big = c;
  }
  if (!big) throw new Error('Não foi possível gerar a imagem.');
  const t = draw(big, { sx: 0, sy: 0, sw: big.width, sh: big.height }, 16, Math.max(1, Math.round(16 * ratio)));
  return { files, width: big.width, height: big.height, color: dominant(big), thumb: t.toDataURL('image/jpeg', 0.6) };
}

/** Primeiro quadro de um GIF ou vídeo (para gerar a capa/pôster), com as medidas originais. */
export async function firstFrame(file: File, kind: 'gif' | 'video'): Promise<{ frame: CanvasImageSource; w: number; h: number; url: string }> {
  const url = URL.createObjectURL(file);
  if (kind === 'gif') {
    const img = await loadImage(url);
    return { frame: img, w: img.naturalWidth, h: img.naturalHeight, url };
  }
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  await new Promise<void>((ok, fail) => {
    v.onloadeddata = () => ok();
    v.onerror = () => fail(new Error('Não foi possível abrir o vídeo. Use MP4 (H.264) ou WebM.'));
  });
  const t = Math.min(0.5, (v.duration || 1) * 0.1);
  if (t > 0) await new Promise<void>((ok) => { v.onseeked = () => ok(); v.currentTime = t; setTimeout(ok, 3000); });
  if (!v.videoWidth) throw new Error('Não foi possível ler o vídeo. Use MP4 (H.264) ou WebM.');
  return { frame: v, w: v.videoWidth, h: v.videoHeight, url };
}
