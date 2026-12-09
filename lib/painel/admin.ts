import 'server-only';
import { revalidateTag } from 'next/cache';
import { teamMember } from './guard';
import type { Role } from './roles';

type Team = NonNullable<Awaited<ReturnType<typeof teamMember>>>;
const RANK: Record<Role, number> = { colunista: 0, editor: 1, admin: 2 };

/** Para ações do painel: sessão com MFA e papel mínimo. A RLS confere de novo no banco. */
export async function need(k: string, min: Role): Promise<Team | { error: string }> {
  const t = await teamMember(k);
  if (!t) return { error: 'Sua sessão expirou. Entre de novo.' };
  if (RANK[t.member.role] < RANK[min]) return { error: min === 'admin' ? 'Só o admin pode fazer isso.' : 'Só editores podem fazer isso.' };
  return t;
}

export const can = (role: Role, min: Role) => RANK[role] >= RANK[min];

export async function readSettings(sb: Team['sb']): Promise<Record<string, unknown>> {
  const { data } = await sb.from('settings').select('data').eq('id', 1).single();
  return (data?.data || {}) as Record<string, unknown>;
}

/** Mescla e grava chaves de `settings.data` (o resto continua como estava). */
export async function patchSettings(sb: Team['sb'], patch: Record<string, unknown>): Promise<string | null> {
  const cur = await readSettings(sb);
  const { error } = await sb.from('settings').update({ data: { ...cur, ...patch }, updated_at: new Date().toISOString() }).eq('id', 1);
  return error ? error.message : null;
}

/** O site lê feed, configurações, anúncios e populares com cache marcado "feed"/"settings". */
export function refreshSite(...extra: string[]) {
  for (const t of ['feed', 'settings', ...extra]) revalidateTag(t, { expire: 0 });
}
