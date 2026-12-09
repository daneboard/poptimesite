'use client';
import { useEffect } from 'react';

const inPainel = (t: EventTarget | null) => t instanceof Element && !!t.closest('.painel');
const editable = (t: EventTarget | null) => t instanceof Element && !!t.closest('input,textarea,select,[contenteditable="true"]');

/**
 * Site como app: sem zoom (pinça, toque duplo, Ctrl+roda, Ctrl +/−/0) e sem o menu do
 * botão direito (nem o "salvar imagem" do toque longo). Campos de texto mantêm o menu
 * (colar). O painel da equipe fica de fora.
 */
export function NoZoom() {
  useEffect(() => {
    const block = (e: Event) => { if (!inPainel(e.target)) e.preventDefault(); };
    const pinch = (e: TouchEvent) => { if (e.touches.length > 1 && !inPainel(e.target)) e.preventDefault(); };
    const wheel = (e: WheelEvent) => { if (e.ctrlKey && !inPainel(e.target)) e.preventDefault(); };
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key) && !inPainel(e.target)) e.preventDefault();
    };
    const menu = (e: MouseEvent) => { if (!inPainel(e.target) && !editable(e.target)) e.preventDefault(); };
    const o = { passive: false } as const;
    document.addEventListener('gesturestart', block, o);
    document.addEventListener('gesturechange', block, o);
    document.addEventListener('touchmove', pinch, o);
    window.addEventListener('wheel', wheel, o);
    window.addEventListener('keydown', keys);
    document.addEventListener('contextmenu', menu);
    return () => {
      document.removeEventListener('gesturestart', block);
      document.removeEventListener('gesturechange', block);
      document.removeEventListener('touchmove', pinch);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keys);
      document.removeEventListener('contextmenu', menu);
    };
  }, []);
  return null;
}
