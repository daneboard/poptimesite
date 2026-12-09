import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const siteHost = (() => {
  try { return process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null; } catch { return null; }
})();

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
];

/**
 * CSP. Sem nonce (as páginas são estáticas/ISR, e nonce obrigaria renderizar cada pedido):
 * scripts só do próprio site + GA4 (após consentimento) + Turnstile (login do painel).
 * Posts de redes entram só como iframe (frame-src). YouTube: iframe + a API de iframe
 * (www.youtube.com/iframe_api), que o player do Video.js carrega só depois do toque em Assistir.
 * Tags de anúncio rodam em /anuncio/<id> (CSP própria, iframe sandbox).
 */
const csp = (frameAncestors: string) => [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://challenges.cloudflare.com https://www.youtube.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  // iframes de vídeo e posts colados no Studio (os mesmos de parseEmbed em lib/embed.ts)
  "frame-src 'self' https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://platform.twitter.com https://www.instagram.com https://www.tiktok.com https://www.threads.net https://www.threads.com https://open.spotify.com https://embed.music.apple.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors ${frameAncestors}`,
  'upgrade-insecure-requests',
].join('; ');
// no `next dev` o HMR precisa de eval: a CSP vale só no build de produção
const prod = process.env.NODE_ENV === 'production';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: false, // o edge da Cloudflare já comprime (brotli)
  images: { unoptimized: true }, // mídia já chega otimizada do pipeline do Studio (R2)
  async headers() {
    return [
      // tudo menos /anuncio/* (tag de terceiros com CSP própria, aberta só em iframe do site)
      { source: '/:path((?!anuncio/).*)', headers: [...securityHeaders, ...(prod ? [{ key: 'Content-Security-Policy', value: csp("'none'") }] : [])] },
      // prévia do Studio: só pode abrir num iframe do próprio painel
      {
        source: '/:k/previa',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: prod ? csp("'self'") : "frame-ancestors 'self'" },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
      // endereços de prévia de versões (…-poptime.….workers.dev) e qualquer outro host: fora do Google,
      // senão o mesmo conteúdo aparece em vários endereços
      ...(siteHost ? [{
        source: '/:path*',
        missing: [{ type: 'host' as const, value: siteHost }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      }] : []),
      {
        source: '/:file(logo-poptime-branco.png|icon-.*\\.png)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
    ];
  },
};

export default config;

// Permite usar bindings da Cloudflare (R2, D1, secrets) no `next dev`.
initOpenNextCloudflareForDev();
