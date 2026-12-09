'use server';

import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { isAdminKey, painelHref } from '@/lib/painel/key';
import { authClient } from '@/lib/painel/supabase';
import { rateLimit } from '@/lib/server/cf';
import { verifyTurnstile } from '@/lib/server/turnstile';

export type FormState = { error?: string; email?: string } | undefined;

const TOO_MANY = 'Muitas tentativas. Espere um minuto e tente de novo.';
const str = (f: FormData, n: string) => String(f.get(n) ?? '').trim();

function guard(k: string) {
  if (!isAdminKey(k)) notFound();
}

async function clientIp() {
  const h = await headers();
  return h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}

/** E-mail + senha (com Turnstile e limite de 5 tentativas/min por IP). */
export async function entrar(k: string, _prev: FormState, f: FormData): Promise<FormState> {
  guard(k);
  const email = str(f, 'email').toLowerCase();
  const password = String(f.get('password') ?? '');
  const ip = await clientIp();
  if (!(await rateLimit('RL_LOGIN', `login:${ip}`))) return { error: TOO_MANY, email };
  if (!(await verifyTurnstile(str(f, 'cf-turnstile-response') || null, ip))) {
    return { error: 'Não deu para confirmar que você é humano. Tente de novo.', email };
  }
  if (!email || !password) return { error: 'Preencha e-mail e senha.', email };
  const sb = await authClient(k);
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: 'E-mail ou senha incorretos.', email };
  const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  redirect(painelHref(k, aal?.nextLevel === 'aal2' ? 'codigo' : 'autenticador'));
}

/** Código de 6 dígitos do Google Authenticator (login com MFA já cadastrado). */
export async function verificarCodigo(k: string, _prev: FormState, f: FormData): Promise<FormState> {
  guard(k);
  const code = str(f, 'code').replace(/\D/g, '');
  if (code.length !== 6) return { error: 'Digite os 6 números que aparecem no app.' };
  const sb = await authClient(k);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(painelHref(k, 'entrar'));
  if (!(await rateLimit('RL_LOGIN', `mfa:${user.id}`))) return { error: TOO_MANY };
  const { data: factors } = await sb.auth.mfa.listFactors();
  const totp = factors?.totp ?? [];
  if (!totp.length) redirect(painelHref(k, 'autenticador'));
  // celular + reserva: o código pode ser de qualquer um dos fatores cadastrados
  for (const factor of totp) {
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (!error) redirect(painelHref(k, 'inicio'));
  }
  return { error: 'Código incorreto ou expirado. Confira se o horário do celular está automático e tente de novo.' };
}

/** Primeiro cadastro do autenticador: confirma o código do QR recém-gerado. */
export async function confirmarAutenticador(k: string, _prev: FormState, f: FormData): Promise<FormState> {
  guard(k);
  const code = str(f, 'code').replace(/\D/g, '');
  const factorId = str(f, 'factor');
  if (code.length !== 6) return { error: 'Digite os 6 números que aparecem no app.' };
  const sb = await authClient(k);
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(painelHref(k, 'entrar'));
  if (!(await rateLimit('RL_LOGIN', `mfa:${user.id}`))) return { error: TOO_MANY };
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: 'Código incorreto. Confira se escaneou o QR desta página e tente o código atual.' };
  redirect(painelHref(k, 'inicio'));
}

/**
 * Convite: o link do e-mail só abre o formulário (nada é gasto no GET, então antivírus de e-mail
 * que "clica" nos links não queimam o convite). O token é validado aqui, junto com a senha nova.
 */
export async function definirSenha(k: string, _prev: FormState, f: FormData): Promise<FormState> {
  guard(k);
  const token = str(f, 'token');
  const password = String(f.get('password') ?? '');
  if (password.length < 12) return { error: 'A senha precisa ter pelo menos 12 caracteres.' };
  if (password !== String(f.get('password2') ?? '')) return { error: 'As duas senhas não são iguais.' };
  if (!(await rateLimit('RL_LOGIN', `senha:${await clientIp()}`))) return { error: TOO_MANY };
  const sb = await authClient(k);
  // nova tentativa depois de uma senha recusada: o convite já foi usado e a sessão já existe
  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    const at = str(f, 'at'), rt = str(f, 'rt');
    const { error } = token
      ? await sb.auth.verifyOtp({ type: 'invite', token_hash: token })
      : at && rt
        ? await sb.auth.setSession({ access_token: at, refresh_token: rt })
        : { error: new Error('sem convite') };
    if (error) return { error: 'Este convite expirou ou já foi usado. Peça um novo convite a um admin.' };
  }
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { error: 'Essa senha não foi aceita. Use uma senha mais longa e difícil de adivinhar.' };
  redirect(painelHref(k, 'autenticador'));
}

export async function sair(k: string) {
  guard(k);
  const sb = await authClient(k);
  await sb.auth.signOut({ scope: 'local' });
  redirect(painelHref(k, 'entrar'));
}
