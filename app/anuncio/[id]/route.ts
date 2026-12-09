import { db } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Tag de anúncio de terceiros (UOL etc.) numa página própria, aberta num iframe sandbox
 * (sem allow-same-origin: não lê cookies nem o DOM do site). Tem CSP própria e aberta,
 * para a tag carregar o que precisar, enquanto o site mantém a CSP restrita.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const notFound = () => new Response(null, { status: 404 });
  if (!UUID.test(id) || !process.env.SUPABASE_URL) return notFound();
  const now = new Date().toISOString();
  const { data } = await db().from('ad_campaigns').select('html,kind,active,starts_at,ends_at').eq('id', id).maybeSingle();
  if (!data || data.kind !== 'html' || !data.active || !data.html) return notFound();
  if ((data.starts_at && data.starts_at > now) || (data.ends_at && data.ends_at <= now)) return notFound();
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}</style></head><body>'
    + data.html + '</body></html>';
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src * data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'",
      'X-Frame-Options': 'SAMEORIGIN',
      'Cache-Control': 'public, max-age=300',
      'X-Robots-Tag': 'noindex',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  });
}
