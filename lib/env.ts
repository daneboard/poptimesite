/** Variáveis de ambiente do servidor (no Worker, o OpenNext copia vars/secrets para process.env). */
export const env = {
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseSecret: process.env.SUPABASE_SECRET_KEY || '',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  deviceSecret: process.env.DEVICE_HMAC_SECRET || 'dev-only-secret',
  adminPath: process.env.ADMIN_PATH || '',
};
export const hasSupabase = () => !!(env.supabaseUrl && env.supabaseSecret);
