#!/usr/bin/env node
/**
 * Gera o SQL de restauração de um backup noturno (db/AAAA-MM-DD.json.gz do R2 poptime-backups).
 *
 *   npx wrangler r2 object get poptime-backups/db/2026-12-10.json.gz --remote --file backup.json.gz
 *   node tools/restore-backup.mjs backup.json.gz [--auth] [--merge] > restore.sql
 *   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f restore.sql
 *
 * O banco de destino precisa das migrações (supabase/migrations) já aplicadas.
 *  --auth     recria as contas da equipe em auth.users (mesmo id e e-mail, sem senha:
 *             cada pessoa entra por "esqueci a senha"/convite). Use num projeto novo.
 *  --stub     só para teste local: auth.users mínimo de supabase/tests/00-supabase-stub.sql.
 * Por padrão os dados atuais das tabelas do backup são apagados antes da carga (tudo numa
 * transação: se algo falhar, nada muda). --merge mantém o que existe e só acrescenta.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
if (!file) { console.error('uso: node tools/restore-backup.mjs backup.json.gz [--auth] [--merge]'); process.exit(1); }
const raw = fs.readFileSync(file);
const data = JSON.parse((raw[0] === 0x1f && raw[1] === 0x8b ? zlib.gunzipSync(raw) : raw).toString('utf8'));
if (data.version !== 1) { console.error('versão de backup desconhecida'); process.exit(1); }

const ident = (s) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error('nome inválido: ' + s); return s; };
const lit = (json) => {
  let tag = 'j'; while (json.includes(`$${tag}$`)) tag += 'x';
  return `$${tag}$${json}$${tag}$`;
};
const out = [];
out.push(`-- backup de ${data.createdAt}`, 'begin;', 'set local session_replication_role = replica; -- sem gatilhos nem checagem de FK durante a carga');
if (args.includes('--auth') && data.authUsers?.length) {
  out.push(`insert into auth.users (id, email${args.includes('--stub') ? '' : ', instance_id, aud, role, created_at, updated_at, email_confirmed_at'})
select id, email${args.includes('--stub') ? '' : ", '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', created_at, now(), now()"}
from json_populate_recordset(null::record, ${lit(JSON.stringify(data.authUsers))}::json) as u(id uuid, email text, created_at timestamptz)
on conflict (id) do nothing;`);
}
const names = Object.keys(data.tables).map(ident);
if (!args.includes('--merge')) out.push(`truncate ${names.map((n) => 'public.' + n).join(', ')} cascade; -- inclui votes (fora do backup)`);
for (const t of names) {
  const list = data.tables[t];
  if (!list.length) continue;
  const cols = [...new Set(list.flatMap((r) => Object.keys(r)))].map(ident).join(', ');
  out.push(`insert into public.${t} (${cols}) overriding system value
select ${cols} from json_populate_recordset(null::public.${t}, ${lit(JSON.stringify(list))}::json)
on conflict do nothing;`);
}
// sequências de identidade (audit_log) seguem do maior id restaurado
out.push(`select setval(pg_get_serial_sequence('public.audit_log', 'id'), greatest((select max(id) from public.audit_log), 1));`);
out.push('commit;');
process.stdout.write(out.join('\n\n') + '\n');
console.error('tabelas:', names.map((n) => `${n}=${data.tables[n].length}`).join(' '));
