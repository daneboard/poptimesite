import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';

interface RateLimiter { limit(o: { key: string }): Promise<{ success: boolean }> }

/** Bindings da Cloudflare (no `next dev` vêm do wrangler via initOpenNextCloudflareForDev). */
export function cfEnv(): Record<string, unknown> {
  try { return getCloudflareContext().env as unknown as Record<string, unknown>; } catch { return {}; }
}

/** Limite de taxa por chave (IP). Sem binding (dev/teste): sempre libera. */
export async function rateLimit(binding: 'RL_VOTE' | 'RL_IP' | 'RL_NEW' | 'RL_LOGIN', key: string): Promise<boolean> {
  const rl = cfEnv()[binding] as RateLimiter | undefined;
  if (!rl) return true;
  try { return (await rl.limit({ key })).success; } catch { return true; }
}

export function clientIp(req: Request): string | null {
  return req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || null;
}

/** Só aceita gravações vindas do próprio site (bloqueia POST de outros domínios). */
export function sameOrigin(req: Request): boolean {
  const o = req.headers.get('origin');
  if (!o) return req.headers.get('sec-fetch-site') === 'same-origin';
  try { return new URL(o).host === new URL(req.url).host; } catch { return false; }
}
