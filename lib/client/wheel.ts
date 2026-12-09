'use client';

/**
 * Rodinha do mouse / trackpad no feed: um card por gesto, como o swipe do celular.
 * - Texto rolável dentro do card (página de texto do guide etc.) rola primeiro;
 *   só quando ele chega ao fim o gesto seguinte troca de card.
 * - Inércia do trackpad não pula vários cards: depois de trocar, espera o gesto
 *   acabar (pausa) ou um empurrão novo (delta grande que não está diminuindo).
 * - Arraste lateral fica com o carrossel do guide; Ctrl+rodinha (zoom) é do navegador.
 */
export function onFeedWheel(feed: HTMLElement, step: (d: number) => void): () => void {
  let locked = false;
  let stepAt = 0;
  let lastAt = 0;
  let lastDelta = 0;
  let innerAt = 0;
  let acc = 0;

  const innerScroller = (t: EventTarget | null, dy: number): boolean => {
    let n = t instanceof Element ? t : null;
    while (n && n !== feed) {
      if (n instanceof HTMLElement && n.scrollHeight > n.clientHeight + 1) {
        const oy = getComputedStyle(n).overflowY;
        if (oy === 'auto' || oy === 'scroll') {
          if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0) return true;
        }
      }
      n = n.parentElement;
    }
    return false;
  };

  const on = (e: WheelEvent) => {
    if (e.ctrlKey) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY;
    if (Math.abs(e.deltaX) > Math.abs(dy)) return;
    const now = performance.now();
    if (innerScroller(e.target, dy)) { innerAt = now; return; }
    e.preventDefault();
    const gap = now - lastAt;
    const mag = Math.abs(dy);
    const growing = mag >= 40 && mag >= lastDelta * 1.1;
    lastAt = now;
    const prev = lastDelta;
    lastDelta = mag;
    // fim da rolagem de um texto interno: a inércia que sobra não troca de card
    if (now - innerAt < 250) { innerAt = now; return; }
    if (locked) {
      if (gap > 180 || (now - stepAt > 450 && growing && mag >= prev)) locked = false;
      else return;
    }
    if (gap > 180) acc = 0;
    acc += dy;
    if (Math.abs(acc) < 24) return;
    locked = true;
    stepAt = now;
    step(acc > 0 ? 1 : -1);
    acc = 0;
  };

  feed.addEventListener('wheel', on, { passive: false });
  return () => feed.removeEventListener('wheel', on);
}
