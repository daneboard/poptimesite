#!/usr/bin/env node
/**
 * Cria (por convite) o primeiro admin do painel. Depois disso, novos membros são
 * convidados pelo próprio admin no painel (Equipe).
 *
 * O e-mail NUNCA fica no repositório: vem do ambiente.
 *
 *   SUPABASE_URL=... SUPABASE_SECRET_KEY=... ADMIN_BOOTSTRAP_EMAIL=... \
 *   NEXT_PUBLIC_SITE_URL=... ADMIN_PATH=... node tools/bootstrap-admin.mjs
 *
 * O convidado recebe um link para definir a senha; no primeiro login o painel exige
 * o cadastro do Google Authenticator (TOTP) antes de mostrar qualquer coisa (RLS só libera aal2).
 * Idempotente: rodar de novo só garante o papel admin.
 */
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_BOOTSTRAP_EMAIL, NEXT_PUBLIC_SITE_URL, ADMIN_PATH } = process.env;
for (const [k, v] of Object.entries({ SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_BOOTSTRAP_EMAIL, NEXT_PUBLIC_SITE_URL, ADMIN_PATH })) {
  if (!v) { console.error(`Falta a variável ${k}.`); process.exit(1); }
}
const email = ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase();
const masked = email.replace(/^(.).*(@.*)$/, '$1***$2');

const sb = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser() {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email?.toLowerCase() === email);
    if (u) return u;
    if (data.users.length < 200) return null;
  }
  return null;
}

let user = await findUser();
if (!user) {
  const redirectTo = new URL(`/${ADMIN_PATH}/definir-senha`, NEXT_PUBLIC_SITE_URL).toString();
  const { data, error } = await sb.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (error) { console.error('Convite falhou:', error.message); process.exit(1); }
  user = data.user;
  console.log(`Convite enviado para ${masked}.`);
} else {
  console.log(`Usuário ${masked} já existe.`);
}

const { error } = await sb.from('profiles').upsert({ id: user.id, role: 'admin' }, { onConflict: 'id' });
if (error) { console.error('Não consegui gravar o papel:', error.message); process.exit(1); }
console.log('Papel admin garantido. Primeiro login: definir senha → cadastrar o Google Authenticator.');
