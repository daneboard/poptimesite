import type { ReactNode } from 'react';

/**
 * Ícones das editorias (traço 2, 24×24, mesmo desenho do resto do app).
 * A chave é a da pílula configurada no painel; editoria nova sem ícone usa a etiqueta.
 */
const PATHS: Record<string, ReactNode> = {
  // Para você: brilho
  all: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  // Em alta: chama
  alta: <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5.5 1-8.5z" />,
  // Música: nota
  musica: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
  // Realities: TV
  realities: <><rect x="3" y="7" width="18" height="13" rx="2.5" /><path d="M8 3l4 4 4-4" /></>,
  // Cinema: claquete
  cinema: <><path d="M4 10h16v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" /><path d="M4 10l-.6-3.2a1.5 1.5 0 0 1 1.2-1.8l12.6-2.3a1.5 1.5 0 0 1 1.8 1.2L19.6 7z" /><path d="M8.5 4.5l2.4 3.6M13.5 3.6l2.4 3.6" /></>,
  // Internet: arroba
  internet: <><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" /></>,
};
const TAG = <><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></>;

export function PillIcon({ k, size = 16 }: { k: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      {PATHS[k] || TAG}
    </svg>
  );
}
