import 'server-only';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase/server';
import { authClient } from './supabase';
import { painelHref } from './key';

import type { Role } from './roles';
export type { Role };
export type Member = { id: string; email: string; name: string; role: Role };

/**
 * Onde a pessoa está no fluxo de entrada:
 *  anon → entrar · enroll → cadastrar o autenticador · challenge → digitar o código · ok → painel.
 * "no-role": conta válida com MFA, mas fora da equipe (sem perfil).
 */
export type Stage =
  | { stage: 'anon' }
  | { stage: 'enroll'; email: string }
  | { stage: 'challenge'; email: string }
  | { stage: 'no-role'; email: string }
  | { stage: 'ok'; member: Member };

export async function painelStage(k: string): Promise<Stage> {
  const sb = await authClient(k);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { stage: 'anon' };
  const email = user.email || '';
  const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== 'aal2') return aal?.nextLevel === 'aal2' ? { stage: 'challenge', email } : { stage: 'enroll', email };
  const { data: p } = await db().from('profiles').select('role, display_name').eq('id', user.id).maybeSingle();
  if (!p) return { stage: 'no-role', email };
  return { stage: 'ok', member: { id: user.id, email, role: p.role as Role, name: p.display_name || email.split('@')[0] } };
}

const home: Record<Stage['stage'], string> = { anon: 'entrar', enroll: 'autenticador', challenge: 'codigo', 'no-role': 'sem-acesso', ok: 'inicio' };

/** Página certa para quem está neste estágio. */
export const stageHref = (k: string, s: Stage) => painelHref(k, home[s.stage]);

/** Garante o estágio esperado; senão, manda para a página certa. */
export async function requireStage<S extends Stage['stage']>(k: string, want: S): Promise<Extract<Stage, { stage: S }>> {
  const s = await painelStage(k);
  if (s.stage !== want) redirect(stageHref(k, s));
  return s as Extract<Stage, { stage: S }>;
}
