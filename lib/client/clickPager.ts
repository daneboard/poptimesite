'use client';
import type React from 'react';
import type { MouseEvent } from 'react';

/**
 * Carrossel no computador: clicar no card passa de página como o swipe do celular
 * (terço esquerdo volta, o resto avança). Só com mouse (hover + ponteiro fino) e
 * nunca quando o clique foi num botão, link, campo ou vídeo dentro da página.
 */
export function clickPager(step?: (el: HTMLElement) => number) {
  return (e: MouseEvent<HTMLElement>) => {
    if (typeof window === 'undefined' || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const t = e.target as HTMLElement;
    if (t.closest('button, a, input, textarea, select, label, video, audio, iframe, [role="button"]')) return;
    if (window.getSelection()?.toString()) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const back = e.clientX - r.left < r.width / 3;
    const d = step ? step(el) : el.clientWidth;
    el.scrollBy({ left: back ? -d : d, behavior: 'smooth' });
  };
}

/** Teclado no carrossel focado: ← e → passam de página. */
export function keyPager(step?: (el: HTMLElement) => number) {
  return (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const el = e.currentTarget;
    const d = step ? step(el) : el.clientWidth;
    el.scrollBy({ left: e.key === 'ArrowLeft' ? -d : d, behavior: 'smooth' });
  };
}
