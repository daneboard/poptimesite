/** Funções de cor portadas literalmente do protótipo (app-mobile.dc.html). */

export type ToneKey =
  | 'sunset' | 'sky' | 'mint' | 'lilac' | 'wine' | 'sand' | 'graphite' | 'lemon' | 'coral' | 'ocean';

export interface Tone { bg: string; fg: string; soft: string }

export const BASE = '#0B0B0B';
export const BRAND = '#FF21ED';
export const INK = '#121014';

const dk = (bg: string): Tone => ({ bg, fg: INK, soft: 'rgba(18,16,20,.10)' });
const lt = (bg: string): Tone => ({ bg, fg: '#FFFFFF', soft: 'rgba(255,255,255,.16)' });

/** Presets dos blocos (HANDOFF.md §Cores). */
export const PRESETS: Record<ToneKey, Tone> = {
  sunset: dk('#FF7A45'), sky: lt('#3B63F5'), mint: dk('#34D399'), lilac: dk('#B9A6FF'), wine: lt('#6E1A36'),
  sand: dk('#EEE2CC'), graphite: lt('#24212A'), lemon: dk('#E6F04D'), coral: dk('#FF8FA3'), ocean: lt('#0E5E6F'),
};

export const PRESET_NAMES: Record<ToneKey, string> = {
  sunset: 'Pôr do sol', sky: 'Céu', mint: 'Menta', lilac: 'Lilás', wine: 'Vinho',
  sand: 'Areia', graphite: 'Grafite', lemon: 'Limão', coral: 'Coral', ocean: 'Oceano',
};

const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));

/** mix(hex, base, amt): amt da cor + (1-amt) da base. Igual ao protótipo. */
export function mix(hex: string, base: string, amt: number): string {
  const a = parse(hex), b = parse(base);
  return '#' + a.map((v, i) => Math.round(v * amt + b[i] * (1 - amt)).toString(16).padStart(2, '0')).join('');
}

export function rgba(hex: string, a: number): string {
  return 'rgba(' + parse(hex).join(',') + ',' + a + ')';
}

/** Luminância relativa WCAG. */
function lum(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Cor automática (extraída da foto): o texto vem do contraste, como nos presets. */
export function toneFromColor(bg: string): Tone {
  return contrast(bg, INK) >= contrast(bg, '#FFFFFF') ? dk(bg) : lt(bg);
}

/**
 * Cor automática pela imagem nas páginas do guide: cada página com foto própria
 * ganha a cor da foto; a capa sem foto usa a cor do card; as demais mantêm o preset.
 */
export function autoPageTones<P extends { type?: unknown; tone?: unknown; media?: unknown }>(pages: P[], cardTone: Tone): P[] {
  return pages.map((p) => {
    const c = (p.media as { color?: string } | null | undefined)?.color;
    if (c) return { ...p, tone: toneFromColor(c) };
    if (p.type === 'cover') return { ...p, tone: cardTone };
    return p;
  });
}

/** "sel" do protótipo: fundo da opção escolhida em versus/paredão. */
export function selected(on: boolean, t: Tone): string {
  return on ? (t.fg === '#FFFFFF' ? 'rgba(255,255,255,.28)' : 'rgba(18,16,20,.18)') : t.soft;
}

/** Fundo do app a partir do card ativo (tinta configurável no admin, padrão 30%). */
export function stageColors(tone: Tone, tintPct = 30) {
  const base = mix(tone.bg, BASE, tintPct / 100);
  return {
    bgBase: base,
    bgGlow: tone.bg,
    fadeA: rgba(base, 0.96),
    fadeB: rgba(base, 0.7),
    fadeC: rgba(base, 0),
  };
}
