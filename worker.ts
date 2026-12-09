/**
 * Worker de produção: o handler do Next (OpenNext) + tarefas agendadas.
 *  - a cada minuto: publica agendados e revalida o feed
 *  - a cada 10 min: alertas de pico de votos
 *  - diário (04:17 UTC): mantém o Supabase Free acordado
 */
// @ts-expect-error: gerado no build (.open-next/worker.js)
import { default as handler } from './.open-next/worker.js';

interface Env { SUPABASE_URL?: string; SUPABASE_SECRET_KEY?: string; CRON_SECRET?: string; WORKER_SELF_REFERENCE?: { fetch: typeof fetch } }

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

export default {
  fetch: handler.fetch,
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const job = async () => {
      if (controller.cron === '* * * * *') {
        const ids = (await rpc(env, 'publish_due')) as string[] | null;
        if (ids && ids.length && env.WORKER_SELF_REFERENCE && env.CRON_SECRET) {
          await env.WORKER_SELF_REFERENCE.fetch('https://self/api/internal/revalidate', {
            method: 'POST',
            headers: { authorization: `Bearer ${env.CRON_SECRET}`, 'content-type': 'application/json' },
            body: JSON.stringify({ tags: ['feed', ...ids.map((i) => 'content:' + i)] }),
          });
        }
      } else if (controller.cron === '*/10 * * * *') {
        await rpc(env, 'detect_vote_spikes');
        await rpc(env, 'refresh_popular');
      } else {
        await rpc(env, 'poll_results', { p_keys: [] }); // keepalive
      }
    };
    ctx.waitUntil(job().catch((e) => console.error('cron', controller.cron, e)));
  },
} satisfies ExportedHandler<Env>;

// Durable Object da fila de revalidação do OpenNext
// @ts-expect-error: gerado no build
export { DOQueueHandler } from './.open-next/worker.js';
