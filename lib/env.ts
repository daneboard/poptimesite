/** Variáveis de ambiente do servidor (no Worker, o OpenNext copia vars/secrets para process.env). */
export const env = {
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseSecret: process.env.SUPABASE_SECRET_KEY || '',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  deviceSecret: process.env.DEVICE_HMAC_SECRET || 'dev-only-secret',
  adminPath: process.env.ADMIN_PATH || '',
};
export const hasSupabase = () => !!(env.supabaseUrl && env.supabaseSecret);
/**
 * Conteúdo público (feed, votos, anúncios) vem do banco?
 * Com CONTENT_SOURCE=seed o site segue com os dados de exemplo mesmo com o Supabase ligado
 * (o painel usa o banco). Trocar para "db" quando o Studio publicar o primeiro conteúdo.
 */
export const publicFromDb = () => hasSupabase() && (process.env.CONTENT_SOURCE || 'db') !== 'seed';
