import { Shell } from '@/components/painel/Shell';
import { TeamEditor, type AuthorView, type MemberView } from '@/components/painel/admin/TeamEditor';
import { PainelProvider } from '@/components/painel/media/ctx';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { can } from '@/lib/painel/admin';
import { picksById } from '@/lib/studio/store';
import { db } from '@/lib/supabase/server';
import type { Role } from '@/lib/painel/roles';

/** Autores e equipe (admin.dc.html): autores públicos (bio, cargo, foto) e quem entra no painel, com papel. */
export default async function Equipe({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const { member } = await requireStage(k, 'ok');
  const sb = await authClient(k);
  const [aQ, pQ, cQ] = await Promise.all([
    sb.from('authors').select('id,slug,name,bio,role_label,avatar_id').order('name'),
    sb.from('profiles').select('id,display_name,role,author_id,created_at').order('created_at'),
    sb.from('content_authors').select('author_id'),
  ]);
  const media = await picksById(sb, (aQ.data || []).map((a) => a.avatar_id as string | null));
  const count = new Map<string, number>();
  for (const r of cQ.data || []) count.set(r.author_id as string, (count.get(r.author_id as string) || 0) + 1);
  const authors: AuthorView[] = (aQ.data || []).map((a) => ({
    id: a.id as string, slug: a.slug as string, name: a.name as string, bio: (a.bio as string) || '', roleLabel: (a.role_label as string) || '',
    avatarId: (a.avatar_id as string) || null, avatar: a.avatar_id ? media.get(a.avatar_id as string) : undefined, contents: count.get(a.id as string) || 0,
  }));

  // e-mails e situação do login (Google Authenticator) só para o admin; vêm do Auth com a chave de serviço
  const isAdmin = can(member.role, 'admin');
  const info = new Map<string, { email: string; mfa: boolean; confirmed: boolean; last: string | null }>();
  if (isAdmin) {
    for (const p of pQ.data || []) {
      const { data } = await db().auth.admin.getUserById(p.id as string);
      const u = data?.user;
      if (u) info.set(u.id, { email: u.email || '', mfa: !!u.factors?.some((f) => f.status === 'verified'), confirmed: !!u.email_confirmed_at, last: u.last_sign_in_at || null });
    }
  }
  const members: MemberView[] = (pQ.data || []).map((p) => ({
    id: p.id as string, name: (p.display_name as string) || '', role: p.role as Role, authorId: (p.author_id as string) || null,
    email: info.get(p.id as string)?.email || '', mfa: info.get(p.id as string)?.mfa ?? null,
    pending: info.has(p.id as string) ? !info.get(p.id as string)!.last : null, me: p.id === member.id,
  }));

  return (
    <Shell k={k} member={member} current="equipe" crumb="Painel" title="Autores e equipe">
      <PainelProvider k={k} role={member.role}>
        {aQ.error ? <div className="err" role="alert">Não foi possível carregar a equipe.</div>
          : <TeamEditor k={k} authors={authors} members={members} canEdit={can(member.role, 'editor')} isAdmin={isAdmin} />}
      </PainelProvider>
    </Shell>
  );
}
