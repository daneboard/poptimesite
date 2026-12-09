import { notFound } from 'next/navigation';
import { isAdminKey } from '@/lib/painel/key';
import { PreviewApp } from '@/components/painel/studio/PreviewApp';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Prévia', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };

/**
 * Prévia do Studio dentro de um iframe (CSS do app isolado do painel, largura de celular).
 * Não tem dados próprios: o card chega do Studio por postMessage (mesma origem).
 */
export default async function Previa({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  if (!isAdminKey(k)) notFound();
  return <PreviewApp />;
}
