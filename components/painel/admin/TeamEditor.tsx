'use client';
import { useState } from 'react';
import { MediaField } from '@/components/painel/media/MediaField';
import type { MediaPick } from '@/lib/studio/media-types';
import type { Role } from '@/lib/painel/roles';
import { apagarAutor, convidarMembro, criarAutorEquipe, mudarMembro, removerMembro, salvarAutor } from '@/app/(painel)/[slug]/admin-actions';
import { useAct } from './ui';

export interface AuthorView { id: string; slug: string; name: string; bio: string; roleLabel: string; avatarId: string | null; avatar?: MediaPick; contents: number }
export interface MemberView { id: string; name: string; role: Role; authorId: string | null; email: string; mfa: boolean | null; pending: boolean | null; me: boolean }

const ROLES: [Role, string, string[]][] = [
  ['admin', 'Editor · admin', ['Publicar', 'Moderar', 'Admin']],
  ['editor', 'Editor', ['Publicar', 'Moderar']],
  ['colunista', 'Colunista', ['Rascunho']],
];
const ROLE_DESC: Record<Role, string> = {
  admin: 'Publica, modera, mexe na home, na publicidade e gerencia a equipe.',
  editor: 'Publica, agenda, modera e organiza a home e a publicidade.',
  colunista: 'Escreve rascunhos; a publicação passa por um editor.',
};

export function TeamEditor({ k, authors, members, canEdit, isAdmin }: { k: string; authors: AuthorView[]; members: MemberView[]; canEdit: boolean; isAdmin: boolean }) {
  const { run, pending } = useAct();
  const [edit, setEdit] = useState<AuthorView | null>(null);
  const [newAuthor, setNewAuthor] = useState('');
  const [inv, setInv] = useState<{ email: string; name: string; role: Role }>({ email: '', name: '', role: 'colunista' });
  const authorName = new Map(authors.map((a) => [a.id, a.name]));

  return (
    <>
      <section className="panel rise">
        <div className="hrow" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Autores</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: 12 }}>Quem assina os conteúdos. Nome, cargo, bio e foto aparecem no site.</p>
          </div>
          {canEdit && (
            <form className="hrow" onSubmit={async (e) => { e.preventDefault(); if (await run(() => criarAutorEquipe(k, newAuthor), 'Autor criado.')) setNewAuthor(''); }}>
              <input className="input" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} placeholder="Nome do novo autor" aria-label="Nome do novo autor" maxLength={60} style={{ width: 200, height: 40 }} />
              <button type="submit" className="btn ink" disabled={pending || !newAuthor.trim()}>+ Autor</button>
            </form>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {authors.map((a) => edit?.id === a.id ? (
            <div key={a.id} className="card2" style={{ flexDirection: 'column', alignItems: 'stretch', background: '#FFFFFF', boxShadow: 'inset 0 0 0 2px #121014' }}>
              <MediaField slot="avatar" label="Foto do autor" compact value={edit.avatar} onChange={(m) => setEdit({ ...edit, avatar: m, avatarId: m?.$media || null })} />
              <label className="field">Nome<input className="input" value={edit.name} maxLength={60} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
              <label className="field">Cargo<input className="input" value={edit.roleLabel} maxLength={60} placeholder="Ex.: Cofundador · editor" onChange={(e) => setEdit({ ...edit, roleLabel: e.target.value })} /></label>
              <label className="field">Bio curta<textarea className="input" value={edit.bio} maxLength={400} rows={3} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} /></label>
              <div className="hrow" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn soft" onClick={() => setEdit(null)}>Cancelar</button>
                <button type="button" className="btn ink" disabled={pending}
                  onClick={async () => { if (await run(() => salvarAutor(k, edit), 'Autor salvo.')) setEdit(null); }}>Salvar</button>
              </div>
            </div>
          ) : (
            <div key={a.id} className="card2" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div className="hrow" style={{ gap: 12, flexWrap: 'nowrap' }}>
                <span className="av d">{a.avatar?.src ? <img src={a.avatar.src} alt="" /> : a.name.slice(0, 1).toUpperCase()}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="d" style={{ fontSize: 26, lineHeight: 1 }}>{a.name}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{a.roleLabel || 'sem cargo'} · {a.contents} {a.contents === 1 ? 'conteúdo' : 'conteúdos'}</div>
                </div>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>{a.bio || '[Bio curta que aparece na página do autor]'}</div>
              {canEdit && (
                <div className="hrow">
                  <button type="button" className="btn soft" style={{ height: 32, fontSize: 12, background: '#FFFFFF' }} onClick={() => setEdit({ ...a })}>Editar</button>
                  {!a.contents && <button type="button" className="btn soft" style={{ height: 32, fontSize: 12, background: '#FFFFFF' }} disabled={pending}
                    onClick={() => window.confirm(`Apagar o autor “${a.name}”?`) && run(() => apagarAutor(k, a.id), 'Autor apagado.')}>Apagar</button>}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="panel rise">
        <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Equipe do painel</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {ROLES.map(([r, l, perms]) => (
            <div key={r} className="card2" style={{ flex: '1 1 220px', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
              <b style={{ fontSize: 14 }}>{l}</b>
              <span className="muted" style={{ fontSize: 12 }}>{ROLE_DESC[r]}</span>
              <div className="hrow" style={{ gap: 4 }}>{perms.map((p) => <span key={p} className="tag" style={{ background: '#FFFFFF' }}>{p}</span>)}</div>
            </div>
          ))}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead><tr><th>Pessoa</th><th>Papel</th><th>Assina como</th><th>Login</th><th /></tr></thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td><div style={{ fontWeight: 600 }}>{m.name || '—'}{m.me && <span className="muted"> (você)</span>}</div>{m.email && <div className="muted" style={{ fontSize: 12 }}>{m.email}</div>}</td>
                  <td>
                    {isAdmin && !m.me ? (
                      <select className="input" value={m.role} disabled={pending} aria-label={`Papel de ${m.name}`} style={{ height: 34, fontSize: 13, width: 150 }}
                        onChange={(e) => run(() => mudarMembro(k, m.id, { role: e.target.value as Role }), 'Papel atualizado.')}>
                        {ROLES.map(([r, l]) => <option key={r} value={r}>{l}</option>)}
                      </select>
                    ) : <span className="tag soft">{ROLES.find((r) => r[0] === m.role)?.[1]}</span>}
                  </td>
                  <td>
                    {isAdmin ? (
                      <select className="input" value={m.authorId || ''} disabled={pending} aria-label={`Autor de ${m.name}`} style={{ height: 34, fontSize: 13, width: 150 }}
                        onChange={(e) => run(() => mudarMembro(k, m.id, { authorId: e.target.value || null }), 'Vínculo atualizado.')}>
                        <option value="">—</option>
                        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    ) : (m.authorId ? authorName.get(m.authorId) : '—')}
                  </td>
                  <td>
                    {m.pending ? <span className="tag soft">convite pendente</span>
                      : m.mfa === null ? <span className="muted">—</span>
                      : m.mfa ? <span className="tag" style={{ background: '#DCF2E6', color: '#0E5232' }}>autenticador ok</span>
                      : <span className="tag soft">sem autenticador</span>}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {isAdmin && !m.me && (
                      <button type="button" className="btn soft" style={{ height: 32, fontSize: 12 }} disabled={pending}
                        onClick={() => window.confirm(`Tirar ${m.name || m.email} do painel?`) && run(() => removerMembro(k, m.id))}>Remover</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isAdmin ? (
          <form className="card2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => convidarMembro(k, inv.email, inv.name, inv.role))) setInv({ email: '', name: '', role: 'colunista' }); }}>
            <b style={{ fontSize: 14, width: '100%' }}>Convidar alguém</b>
            <input className="input" type="email" required value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} placeholder="e-mail" aria-label="E-mail" style={{ flex: '2 1 200px', background: '#FFFFFF' }} />
            <input className="input" value={inv.name} maxLength={60} onChange={(e) => setInv({ ...inv, name: e.target.value })} placeholder="nome" aria-label="Nome" style={{ flex: '1 1 140px', background: '#FFFFFF' }} />
            <select className="input" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value as Role })} aria-label="Papel" style={{ flex: '1 1 140px', background: '#FFFFFF' }}>
              {ROLES.map(([r, l]) => <option key={r} value={r}>{l}</option>)}
            </select>
            <button type="submit" className="btn ink" disabled={pending}>Enviar convite</button>
            <span className="muted" style={{ fontSize: 12, width: '100%' }}>A pessoa recebe um link para criar a senha e, no primeiro login, cadastra o Google Authenticator. Sem isso, nada do painel abre.</span>
          </form>
        ) : <p className="muted" style={{ margin: 0, fontSize: 12 }}>Só o admin convida pessoas e muda papéis.</p>}
      </section>
    </>
  );
}
