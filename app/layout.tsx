import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Mona_Sans } from 'next/font/google';
import '@/styles/base.css';
import '@/styles/fade-midia.css';
import { NoZoom } from '@/components/app/NoZoom';

// Mona Sans: todo o texto. Títulos: Thunder (quando a licença chegar) com Barlow Condensed de reserva.
const mona = Mona_Sans({ subsets: ['latin', 'latin-ext'], weight: 'variable', display: 'swap', variable: '--font-mona' });
const title = Barlow_Condensed({ subsets: ['latin', 'latin-ext'], weight: ['600', '700', '800'], display: 'swap', variable: '--font-title', preload: true });

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'POPTime', template: '%s | POPTime' },
  description: 'Cultura pop em cards: guides, enquetes, quiz, rankings e opinião. Sem cadastro.',
  applicationName: 'POPTime',
  openGraph: { siteName: 'POPTime', locale: 'pt_BR', type: 'website' },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, 'max-image-preview': 'large' },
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
