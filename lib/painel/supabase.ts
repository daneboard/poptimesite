import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Cliente do Supabase Auth do painel, sempre no servidor (o navegador nunca fala com o Supabase).
 * Sessão em cookie HttpOnly, Secure, SameSite=Strict e restrito ao caminho do painel:
 * o site público nunca recebe esse cookie.
 */
export async function authClient(k: string) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase não configurado (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY).');
  const store = await cookies();
  const secure = process.env.NODE_ENV === 'production';
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) {
            store.set(name, value, { ...options, path: `/${k}`, httpOnly: true, secure, sameSite: 'strict' });
          }
        } catch {
          // Server Component: cookies só de leitura. A sessão é gravada nas Server Actions.
        }
      },
    },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
