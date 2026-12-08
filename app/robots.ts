import type { MetadataRoute } from 'next';

// O painel NÃO aparece aqui de propósito: listar o caminho revelaria a URL secreta.
// Ele se protege sozinho (404 fora do segredo, noindex, Access, senha + TOTP).
export default function robots(): MetadataRoute.Robots {
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }],
    sitemap: [site + '/sitemap.xml'],
  };
}
