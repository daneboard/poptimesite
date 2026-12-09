'use client';
import { createContext, useContext } from 'react';
import type { Role } from '@/lib/painel/roles';

/** Segredo da URL do painel (já está na barra de endereço) e papel de quem está usando. */
export const PainelCtx = createContext<{ k: string; role: Role }>({ k: '', role: 'colunista' });
export const usePainel = () => useContext(PainelCtx);

export function PainelProvider({ k, role, children }: { k: string; role: Role; children: React.ReactNode }) {
  return <PainelCtx.Provider value={{ k, role }}>{children}</PainelCtx.Provider>;
}
