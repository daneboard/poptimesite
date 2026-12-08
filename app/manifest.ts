import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'POPTime',
    short_name: 'POPTime',
    description: 'Cultura pop em cards. Sem cadastro.',
    start_url: '/?utm_source=pwa',
    display: 'standalone',
    background_color: '#0B0B0B',
    theme_color: '#0B0B0B',
    lang: 'pt-BR',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
  };
}
