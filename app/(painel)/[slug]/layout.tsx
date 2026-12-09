import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Inter } from 'next/font/google';
import { isAdminKey } from '@/lib/painel/key';
import '@/styles/painel.css';

// Fonte do protótipo do admin (admin.dc.html). Só é baixada dentro do painel.
const inter = Inter({ subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-painel' });

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { absolute: 'POPTime · painel' },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
  referrer: 'no-referrer',
};

export const viewport: Viewport = { themeColor: '#F4F3F1', colorScheme: 'light', maximumScale: 5, userScalable: true };

/** Qualquer segmento diferente do segredo responde o mesmo 404 do site. */
export default async function PainelLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isAdminKey(slug)) notFound();
  return <div className={`painel ${inter.variable}`}>{children}</div>;
}
