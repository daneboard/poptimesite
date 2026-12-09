/**
 * Backup noturno do banco (rodado pelo cron diário do Worker). Exporta as tabelas pelo
 * REST do Supabase com a chave de serviço e grava um JSON gzip no R2 `poptime-backups`
 * (db/AAAA-MM-DD.json.gz), guardando 30 dias. Restaurar: tools/restore-backup.mjs.
 *
 * Fora do backup, de propósito: `votes` (votos brutos por aparelho; as contagens ficam
 * em `poll_counts`) e senhas (o Supabase Auth não as expõe; quem voltar redefine a senha).
 */

/** Na ordem de restauração (dependências primeiro). */
export const BACKUP_TABLES = [
  'media', 'authors', 'profiles', 'contents', 'content_authors', 'content_media', 'feed_slots',
  'polls', 'poll_counts', 'ad_placements', 'ad_campaigns', 'ad_stats', 'settings', 'synonyms',
  'popular', 'alerts', 'audit_log', 'slug_redirects',
] as const;

const KEEP_DAYS = 30;
const PAGE = 1000;

interface Env { SUPABASE_URL?: string; SUPABASE_SECRET_KEY?: string; BACKUPS?: R2Bucket }

async function rows(env: Env, path: string): Promise<unknown[]> {
  const out: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const r = await fetch(`${env.SUPABASE_URL}${path}`, {
      headers: {
        apikey: env.SUPABASE_SECRET_KEY!, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
        'range-unit': 'items', range: `${from}-${from + PAGE - 1}`,
      },
    });
    if (!r.ok && r.status !== 416) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    const page = r.status === 416 ? [] : ((await r.json()) as unknown[]);
    out.push(...page);
    if (page.length < PAGE) return out;
  }
}

async function users(env: Env) {
  const out: { id: string; email?: string; created_at?: string }[] = [];
  for (let p = 1; p < 50; p++) {
    const r = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users?page=${p}&per_page=500`, {
      headers: { apikey: env.SUPABASE_SECRET_KEY!, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}` },
    });
    if (!r.ok) throw new Error(`auth users: ${r.status}`);
    const { users: list } = (await r.json()) as { users: { id: string; email?: string; created_at?: string }[] };
    out.push(...list.map((u) => ({ id: u.id, email: u.email, created_at: u.created_at })));
    if (list.length < 500) return out;
  }
  return out;
}

export async function runBackup(env: Env, now = new Date()): Promise<{ key: string; bytes: number; counts: Record<string, number> } | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY || !env.BACKUPS) return null;
  const tables: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  for (const t of BACKUP_TABLES) {
    tables[t] = await rows(env, `/rest/v1/${t}?select=*`);
    counts[t] = tables[t].length;
  }
  const auth = await users(env);
  counts.auth_users = auth.length;
  const body = JSON.stringify({ version: 1, createdAt: now.toISOString(), tables, authUsers: auth });
  const gz = await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const key = `db/${now.toISOString().slice(0, 10)}.json.gz`;
  await env.BACKUPS.put(key, gz, {
    httpMetadata: { contentType: 'application/json', contentEncoding: 'gzip' },
    customMetadata: { counts: JSON.stringify(counts) },
  });
  // retenção
  const limit = new Date(now.getTime() - KEEP_DAYS * 86400_000).toISOString().slice(0, 10);
  const old = (await env.BACKUPS.list({ prefix: 'db/' })).objects.map((o) => o.key).filter((k) => k.slice(3, 13) < limit);
  if (old.length) await env.BACKUPS.delete(old);
  return { key, bytes: gz.byteLength, counts };
}
