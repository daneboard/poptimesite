import type { CSSProperties } from 'react';
import type { Tone } from '@/lib/color';

/**
 * Variáveis de cor do card. As partes interativas usam var(--soft), var(--fg) etc.,
 * então o servidor manda só o HTML e o cliente não precisa saber a cor.
 */
export function toneStyle(t: Tone, extra?: CSSProperties): CSSProperties {
  const white = t.fg === '#FFFFFF';
  return {
    ['--tone' as string]: t.bg,
    ['--fg' as string]: t.fg,
    ['--soft' as string]: t.soft,
    ['--sel' as string]: white ? 'rgba(255,255,255,.28)' : 'rgba(18,16,20,.18)',
    ['--sel2' as string]: white ? 'rgba(255,255,255,.28)' : 'rgba(18,16,20,.16)',
    background: t.bg,
    color: t.fg,
    ...extra,
  } as CSSProperties;
}
