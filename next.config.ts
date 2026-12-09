import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: false, // o edge da Cloudflare já comprime (brotli)
  images: { unoptimized: true }, // mídia já chega otimizada do pipeline do Studio (R2)
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // prévia do Studio: só pode abrir num iframe do próprio painel
      {
        source: '/:k/previa',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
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
