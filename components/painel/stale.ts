'use client';

/**
 * Falha de uma Server Action no navegador. Online, quase sempre é o painel que foi atualizado
 * (deploy) com a aba aberta: as ações antigas deixam de existir. Nunca deixe o erro subir para o
 * React (dentro de transição ele derruba a página inteira): pegue e mostre esta mensagem.
 * Também avisa o Studio, que grava a cópia local na hora.
 */
export const STALE_EVENT = 'painel:stale';

export function actionFailed(): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sem conexão. Tente de novo.';
  try { window.dispatchEvent(new Event(STALE_EVENT)); } catch { /* */ }
  return 'O painel foi atualizado. Recarregue a página para continuar (o que você fez no Studio fica guardado neste navegador).';
}
