'use client';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

/**
 * Janelas (recorte, galeria) saem direto na raiz do painel: dentro de um bloco com
 * animação/transform, `position: fixed` passa a valer em relação ao bloco e a janela
 * aparecia lá embaixo, no meio do formulário.
 */
export function PainelPortal({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.querySelector('.painel') || document.body);
}
