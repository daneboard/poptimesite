/**
 * Worker de produção: o handler do Next (OpenNext) + tarefas agendadas.
 *  - a cada minuto: publica agendados e revalida o feed
 *  - a cada 10 min: alertas de pico de votos e populares (revalida o feed se o top 5 mudou)
 *  - diário (04:17 UTC): mantém o Supabase Free acordado e faz o backup do banco no R2
 */
// @ts-expect-error: gerado no build (.open-next/worker.js)
import { default as handler } from './.open-next/worker.js';
import { runBackup } from './lib/backup/export';

interface Env { SUPABASE_URL?: string; SUPABASE_SECRET_KEY?: string; CRON_SECRET?: string; WORKER_SELF_REFERENCE?: { fetch: typeof fetch }; BACKUPS?: R2Bucket }

async function rpc(env: Env, fn: string, args: Record<string, unknown> = {}) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_SECRET_KEY, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  return r.json();
}

async function revalidate(env: Env, tags: string[]) {
  if (!env.WORKER_SELF_REFERENCE || !env.CRON_SECRET) return;
  await env.WORKER_SELF_REFERENCE.fetch('https://self/api/internal/revalidate', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.CRON_SECRET}`, 'content-type': 'application/json' },
    body: JSON.stringify({ tags }),
  });
}

export default {
  fetch: handler.fetch,
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const job = async () => {
      if (controller.cron === '* * * * *') {
        const ids = (await rpc(env, 'publish_due')) as string[] | null;
        if (ids && ids.length) await revalidate(env, ['feed', ...ids.map((i) => 'content:' + i)]);
      } else if (controller.cron === '*/10 * * * *') {
        await rpc(env, 'detect_vote_spikes');
        // só revalida o site quando o top 5 dos populares mudou (a função devolve 0 se não mudou)
        const changed = (await rpc(env, 'refresh_popular')) as number | null;
        if (changed) await revalidate(env, ['feed']);
      } else {
        await rpc(env, 'poll_results', { p_keys: [] }); // keepalive
        const b = await runBackup(env);
        if (b) console.log('backup', b.key, b.bytes, JSON.stringify(b.counts));
      }
    };
    ctx.waitUntil(job().catch((e) => console.error('cron', controller.cron, e)));
  },
} satisfies ExportedHandler<Env>;

// Durable Object da fila de revalidação do OpenNext
// @ts-expect-error: gerado no build
export { DOQueueHandler } from './.open-next/worker.js';
