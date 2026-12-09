import { notFound, redirect } from 'next/navigation';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { painelHref } from '@/lib/painel/key';
import { isFormat, newDraft } from '@/lib/studio/formats';
import { isUuid, listAuthors, loadDraft } from '@/lib/studio/store';
import { PainelProvider } from '@/components/painel/media/ctx';
import { Studio } from '@/components/painel/studio/Studio';

export const metadata = { title: 'Studio' };

/** Studio: /<K>/studio/novo?formato=enquete cria um id e abre o editor; /<K>/studio/<id> edita. */
export default async function StudioPage({ params, searchParams }: {
  params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ formato?: string }>;
}) {
  const { slug: k, id } = await params;
  const { formato } = await searchParams;
  const { member } = await requireStage(k, 'ok');
  if (id === 'novo') redirect(painelHref(k, `studio/${crypto.randomUUID()}${isFormat(formato) ? '?formato=' + formato : ''}`));
  if (!isUuid(id)) notFound();
  const sb = await authClient(k);
  const [found, authors] = await Promise.all([loadDraft(sb, id), listAuthors(sb)]);
  const draft = found || newDraft(id, isFormat(formato) ? formato : 'materia');
  return (
    <PainelProvider k={k} role={member.role}>
      <Studio key={id} initial={draft} authors={authors} isNew={!found} />
    </PainelProvider>
  );
}
