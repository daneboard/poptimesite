import { Shell } from '@/components/painel/Shell';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { can, readSettings } from '@/lib/painel/admin';
import { REACTION_LABELS, cleanReactions } from '@/lib/studio/formats';
import { ReactionsDefaults } from '@/components/painel/admin/ReactionsDefaults';

const ST = { on: ['ativo', '#DCF2E6', '#0E5232'], off: ['não configurado', '#ECE9E6', '#5F5A63'], soon: ['em breve', '#ECE9E6', '#5F5A63'] } as const;

/** Configurações (admin.dc.html): marca e situação real das integrações. */
export default async function Configuracoes({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const { member } = await requireStage(k, 'ok');
  const sd = await readSettings(await authClient(k));
  const reactions = cleanReactions(sd.guideReactions) || REACTION_LABELS;
  const ga = !!process.env.NEXT_PUBLIC_GA_ID;
  const turnstile = !!process.env.TURNSTILE_SITE_KEY;
  const integ: [string, string, keyof typeof ST][] = [
    ['Aviso de privacidade (LGPD)', 'Banner na primeira visita; Analytics e tags de anúncio só com “Aceitar tudo”.', 'on'],
    ['Analytics de eventos (GA4)', ga ? 'Ligado, só com consentimento do leitor.' : 'Falta o ID do GA4 (NEXT_PUBLIC_GA_ID) no deploy. Até lá nada é medido.', ga ? 'on' : 'off'],
    ['Anúncios', 'Campanhas próprias e tags de terceiros (ex.: UOL) em Publicidade.', 'on'],
    ['Proteção do login', turnstile ? 'Turnstile + limite de tentativas + Google Authenticator.' : 'Limite de tentativas + Google Authenticator.', 'on'],
    ['Notificações (PWA)', 'Fase 3 · só rituais.', 'soon'],
  ];
  return (
    <Shell k={k} member={member} current="configuracoes" crumb="Painel" title="Configurações">
      <div className="rise" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <section className="panel" style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Marca</h2>
          <div className="hrow" style={{ flexWrap: 'nowrap' }}><span style={{ width: 40, height: 40, flex: 'none', borderRadius: 10, background: '#FF21ED' }} /><div><div style={{ fontSize: 14, fontWeight: 700 }}>Cor da marca</div><div className="muted" style={{ fontSize: 12 }}>#FF21ED + preto · só no topo, nas pílulas e na busca</div></div></div>
          <div className="hrow" style={{ flexWrap: 'nowrap' }}><span className="d" style={{ width: 40, height: 40, flex: 'none', borderRadius: 10, background: '#121014', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>Aa</span><div><div style={{ fontSize: 14, fontWeight: 700 }}>Fonte de títulos</div><div className="muted" style={{ fontSize: 12 }}>Thunder · negrito e seminegrito (substituta: Barlow Condensed)</div></div></div>
          <div className="hrow" style={{ flexWrap: 'nowrap' }}><span style={{ width: 40, height: 40, flex: 'none', borderRadius: 10, background: '#0B0B0B' }} /><div><div style={{ fontSize: 14, fontWeight: 700 }}>Modo único</div><div className="muted" style={{ fontSize: 12 }}>Sem claro/escuro: fundo escuro tingido pela cor do card na tela. Ajustes em Home e feed.</div></div></div>
        </section>
        <section className="panel" style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Reações do guide</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Os botões de voto que aparecem nas páginas de texto e de opinião do guide.</p>
          <ReactionsDefaults k={k} initial={reactions} canEdit={can(member.role, 'editor')} />
        </section>
        <section className="panel" style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Integrações e privacidade</h2>
          {integ.map(([l, d, s]) => (
            <div key={l} className="rule" style={{ cursor: 'default' }}>
              <span><b>{l}</b><small>{d}</small></span>
              <span className="tag" style={{ background: ST[s][1], color: ST[s][2] }}>{ST[s][0]}</span>
            </div>
          ))}
        </section>
      </div>
    </Shell>
  );
}
