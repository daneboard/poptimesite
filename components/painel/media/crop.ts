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

/**
 * Cor dominante (para a cor automática do bloco). Agrupa os pixels em 512 caixas de cor e soma
 * pesos: mais cor (croma) pesa mais; quase preto e quase branco pesam pouco, para um fundo escuro
 * ou estourado não vencer o assunto da foto; a parte de baixo pesa um pouco mais, porque é onde a
 * imagem se funde com o bloco. Cada caixa soma metade do peso das vizinhas (tons parecidos que
 * caíram em caixas diferentes contam juntos) e a cor final é a média dos pixels próximos da vencedora.
 */
function dominant(c: HTMLCanvasElement): string {
  const N = 48;
  const s = document.createElement('canvas'); s.width = N; s.height = N;
  const x = s.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(c, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data;
  const n = N * N;
  const wt = new Float32Array(n);
  const box = new Uint16Array(n);
  const sum = new Float32Array(512);
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const light = (max + min) / 510, chroma = (max - min) / 255;
    const lf = light < 0.06 ? 0.12 : light < 0.22 ? 0.12 + 0.88 * ((light - 0.06) / 0.16) : light > 0.95 ? 0.6 : 1;
    const row = Math.floor(i / N) / (N - 1);
    wt[i] = (0.55 + 2.2 * chroma) * lf * (0.8 + 0.5 * row);
    box[i] = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    sum[box[i]] += wt[i];
  }
  let best = -1, top = -1;
  for (let k = 0; k < 512; k++) {
    if (!sum[k]) continue;
    const kr = k >> 6, kg = (k >> 3) & 7, kb = k & 7;
    let score = sum[k];
    for (let dr = -1; dr <= 1; dr++) for (let dg = -1; dg <= 1; dg++) for (let db = -1; db <= 1; db++) {
      const r = kr + dr, g = kg + dg, b = kb + db;
      if ((dr || dg || db) && r >= 0 && r < 8 && g >= 0 && g < 8 && b >= 0 && b < 8) score += 0.5 * sum[(r << 6) | (g << 3) | b];
    }
    if (score > top) { top = score; best = k; }
  }
  if (best < 0) return '#808080';
  const avg = (keep: (i: number) => boolean) => {
    let r = 0, g = 0, b = 0, w = 0;
    for (let i = 0; i < n; i++) if (keep(i)) { r += d[i * 4] * wt[i]; g += d[i * 4 + 1] * wt[i]; b += d[i * 4 + 2] * wt[i]; w += wt[i]; }
    return [r / w, g / w, b / w];
  };
  const m = avg((i) => box[i] === best);
  const out = avg((i) => (d[i * 4] - m[0]) ** 2 + (d[i * 4 + 1] - m[1]) ** 2 + (d[i * 4 + 2] - m[2]) ** 2 < 45 * 45);
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return ('#' + hex(out[0]) + hex(out[1]) + hex(out[2])).toUpperCase();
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

/** Lado maior do original guardado para recortar de novo. */
export const ORIG_MAX = 2400;

/**
 * Original reduzido (até 2400 px no lado maior) para guardar junto com o recorte: com ele,
 * "Recortar de novo" parte da foto inteira, não do recorte anterior. `scale` = original ÷ fonte.
 */
export async function exportOrig(img: HTMLImageElement): Promise<{ blob: Blob; scale: number }> {
  const w0 = img.naturalWidth, h0 = img.naturalHeight;
  const scale = Math.min(1, ORIG_MAX / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * scale)), h = Math.max(1, Math.round(h0 * scale));
  const type = (await webpSupported()) ? 'image/webp' : 'image/jpeg';
  const b = await toBlob(draw(img, { sx: 0, sy: 0, sw: w0, sh: h0 }, w, h), type, 0.86);
  if (!b) throw new Error('Não foi possível gerar a imagem.');
  return { blob: b, scale: w / w0 };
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
