import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Mona_Sans } from 'next/font/google';
import '@/styles/base.css';
import '@/styles/fade-midia.css';
import { NoZoom } from '@/components/app/NoZoom';
import { SITE_DESCRIPTION } from '@/lib/seo';

// Mona Sans: todo o texto. Títulos: Thunder (quando a licença chegar) com Barlow Condensed de reserva.
const mona = Mona_Sans({ subsets: ['latin', 'latin-ext'], weight: 'variable', display: 'swap', variable: '--font-mona' });
const title = Barlow_Condensed({ subsets: ['latin', 'latin-ext'], weight: ['600', '700', '800'], display: 'swap', variable: '--font-title', preload: true });

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'POPTime', template: '%s | POPTime' },
  description: SITE_DESCRIPTION,
  alternates: { types: { 'application/rss+xml': [{ url: '/feed.xml', title: 'POPTime' }] } },
  applicationName: 'POPTime',
  openGraph: { siteName: 'POPTime', locale: 'pt_BR', type: 'website', images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'POPTime' }] },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  icons: { icon: [{ url: '/icon-32.png', sizes: '32x32' }, { url: '/icon-192.png', sizes: '192x192' }], apple: '/icon-180.png' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // site como app: sem zoom (o painel libera no layout dele)
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0B0B0B',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${mona.variable} ${title.variable}`}>
      <body>{children}<NoZoom /></body>
    </html>
  );
}
