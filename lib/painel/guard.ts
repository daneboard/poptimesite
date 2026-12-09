import 'server-only';
import { isAdminKey } from './key';
import { painelStage, type Member } from './session';
import { authClient } from './supabase';

/** Para Server Actions e rotas do painel: só quem está na equipe com MFA (aal2). */
export async function teamMember(k: string): Promise<{ member: Member; sb: Awaited<ReturnType<typeof authClient>> } | null> {
  if (!isAdminKey(k)) return null;
  const s = await painelStage(k);
  if (s.stage !== 'ok') return null;
  return { member: s.member, sb: await authClient(k) };
}
