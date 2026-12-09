import { Shell } from '@/components/painel/Shell';
import { requireStage } from '@/lib/painel/session';

// KPIs do admin.dc.html: chegam com o GA4 (fase 12); até lá, "aguardando baseline" como no protótipo.
const KPIS = ['Sessões vindas das redes', 'Conclusão de guides', 'Votos e participações', 'Páginas por sessão', 'Retenção D7', 'RPM / receita por sessão'];

export default async function Inicio({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const { member } = await requireStage(k, 'ok');
  return (
    <Shell k={k} member={member} current="inicio" crumb="Painel" title="Visão geral">
      <div className="rise" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
        {KPIS.map((label) => (
          <div key={label} className="kpi">
            <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
            <span className="d" style={{ fontSize: 38, lineHeight: 1 }}>—</span>
            <span className="muted" style={{ fontSize: 11 }}>aguardando baseline</span>
          </div>
        ))}
      </div>
      <section className="panel rise">
        <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Painel em construção</h2>
        <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
          Login, senha e Google Authenticator já estão ativos. As próximas seções entram aqui uma a uma, começando pelo Studio.
        </p>
      </section>
    </Shell>
  );
}
