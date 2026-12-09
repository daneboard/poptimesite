'use client';
import { createContext, useContext } from 'react';
import type { Role } from '@/lib/painel/roles';

/** Segredo da URL do painel (já está na barra de endereço) e papel de quem está usando. */
export const PainelCtx = createContext<{ k: string; role: Role; reactions?: string[] }>({ k: '', role: 'colunista' });
export const usePainel = () => useContext(PainelCtx);

/** `reactions`: reações padrão das páginas novas do guide (Configurações). */
export function PainelProvider({ k, role, reactions, children }: { k: string; role: Role; reactions?: string[]; children: React.ReactNode }) {
  return <PainelCtx.Provider value={{ k, role, reactions }}>{children}</PainelCtx.Provider>;
}
