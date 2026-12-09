import 'server-only';

/** Segredo da URL do painel (secret ADMIN_PATH, 24+ caracteres). Sem ele, o painel não existe. */
export function adminKey(): string | null {
  const k = process.env.ADMIN_PATH || '';
  return k.length >= 24 ? k : null;
}

/** Compara em tempo constante: a resposta não pode dar pistas do segredo. */
export function isAdminKey(k: string): boolean {
  const s = adminKey();
  if (!s || k.length !== s.length) return false;
  let d = 0;
  for (let i = 0; i < s.length; i++) d |= s.charCodeAt(i) ^ k.charCodeAt(i);
  return d === 0;
}

export const painelHref = (k: string, p = '') => `/${k}${p ? '/' + p : ''}`;
