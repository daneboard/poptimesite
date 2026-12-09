import Link from 'next/link';
import { painelHref } from '@/lib/painel/key';
import type { Member } from '@/lib/painel/session';
import { sair } from '@/app/(painel)/[slug]/actions';
import { Toaster } from './admin/ui';

/** Seções do admin (admin.dc.html, sem a Central BBB, que está pausada). `ready` = já funciona. */
const SECTIONS: { id: string; label: string; ready?: boolean }[] = [
  { id: 'inicio', label: 'Visão geral', ready: true },
  { id: 'conteudos', label: 'Conteúdos', ready: true },
  { id: 'feed', label: 'Home e feed', ready: true },
  { id: 'enquetes', label: 'Enquetes e votos', ready: true },
  { id: 'publicidade', label: 'Publicidade', ready: true },
  { id: 'comunidade', label: 'Comunidade', ready: true },
  { id: 'equipe', label: 'Autores e equipe', ready: true },
  { id: 'seo', label: 'Busca e SEO', ready: true },
  { id: 'configuracoes', label: 'Configurações', ready: true },
];

const ROLE: Record<Member['role'], string> = { admin: 'Editor · admin', editor: 'Editor', colunista: 'Colunista' };

/** Moldura do painel: menu lateral + cabeçalho da área (port do admin.dc.html). */
export function Shell({ k, member, current, crumb, title, actions, children }: {
  k: string; member: Member; current: string; crumb: string; title: string; actions?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div style={{ minHeight: '100%', boxSizing: 'border-box', display: 'flex', flexWrap: 'wrap' }}>
      <aside style={{ flex: '1 1 230px', maxWidth: 260, boxSizing: 'border-box', padding: '22px 14px', background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ padding: '0 8px' }}>
          <div className="d logo">poptime<span>.</span></div>
          <div className="muted" style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>painel admin</div>
        </div>
        <nav aria-label="Seções do painel" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {SECTIONS.map((s) =>
            s.ready ? (
              <Link key={s.id} href={painelHref(k, s.id)} className={`navi${s.id === current ? ' on' : ''}`} aria-current={s.id === current ? 'page' : undefined}>
                <span>{s.label}</span>
              </Link>
            ) : (
              <span key={s.id} className="navi" aria-disabled="true">
                <span>{s.label}</span>
                <span className="tag" style={{ background: '#ECE9E6', color: '#121014' }}>em breve</span>
              </span>
            ),
          )}
        </nav>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px' }}>
          <div aria-hidden="true" style={{ width: 36, height: 36, flex: 'none', borderRadius: 18, background: '#4A4250', color: '#FFFFFF', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {member.name.slice(0, 1).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>{member.name}</div>
            <div className="muted" style={{ fontSize: 12 }}>{ROLE[member.role]}</div>
          </div>
          <form action={sair.bind(null, k)}>
            <button type="submit" className="ic" title="Sair" aria-label="Sair">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l5-5-5-5" /><path d="M15 12H4" /></svg>
            </button>
          </form>
        </div>
      </aside>
      <main style={{ flex: '999 1 640px', minWidth: 0, boxSizing: 'border-box', padding: '22px 28px 40px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{crumb}</div>
            <h1 className="d" style={{ margin: 0, fontSize: 44, lineHeight: 1 }}>{title}</h1>
          </div>
          {actions}
        </div>
        {children}
        <Toaster />
      </main>
    </div>
  );
}
