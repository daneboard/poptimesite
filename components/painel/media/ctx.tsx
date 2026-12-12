'use client';
import { createContext, useContext } from 'react';
import type { Role } from '@/lib/painel/roles';

/** Segredo da URL do painel (já está na barra de endereço) e papel de quem está usando. */
export const PainelCtx = createContext<{ k: string; role: Role; reactions?: string[]; editorias?: { key: string; label: string; visible: boolean }[] }>({ k: '', role: 'colunista' });
export const usePainel = () => useContext(PainelCtx);

/** `reactions`: reações padrão das páginas novas do guide (Configurações). `editorias`: pílulas de Home e feed. */
export function PainelProvider({ k, role, reactions, editorias, children }: {
  k: string; role: Role; reactions?: string[]; editorias?: { key: string; label: string; visible: boolean }[]; children: React.ReactNode;
}) {
  return <PainelCtx.Provider value={{ k, role, reactions, editorias }}>{children}</PainelCtx.Provider>;
}
