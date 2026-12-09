import { Shell } from '@/components/painel/Shell';
import { Synonyms } from '@/components/painel/admin/Synonyms';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { can } from '@/lib/painel/admin';

/** Busca e SEO (admin.dc.html): sinônimos da busca do app e os padrões de título/URL do site. */
export default async function Seo({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const { member } = await requireStage(k, 'ok');
  const sb = await authClient(k);
  const [synQ, missQ] = await Promise.all([
    sb.from('synonyms').select('from_term,to_term').order('from_term'),
    sb.from('contents').select('id', { count: 'exact', head: true }).eq('status', 'published').or('seo_description.is.null,seo_description.eq.'),
  ]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
  const host = site.replace(/^https?:\/\//, '');

  return (
    <Shell k={k} member={member} current="seo" crumb="Painel" title="Busca e SEO">
      <div className="rise" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <section className="panel" style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Sinônimos da busca</h2>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>O que o leitor digita na barra de baixo e o que deve aparecer. Vale na hora, sem acento e sem diferença de maiúsculas.</p>
          {synQ.error ? <div className="err" role="alert">Não foi possível carregar.</div>
            : <Synonyms k={k} list={(synQ.data || []).map((s) => ({ from: s.from_term as string, to: s.to_term as string }))} canEdit={can(member.role, 'editor')} />}
        </section>
        <section className="panel" style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Mais buscados</h2>
          <div className="muted" style={{ fontSize: 13 }}>— aguardando dados de busca (chegam com o Analytics, só de quem aceitar os cookies).</div>
          <h2 className="d" style={{ margin: '8px 0 0', fontSize: 24 }}>Metadados padrão</h2>
          <div style={{ fontSize: 13, lineHeight: 1.7 }}>
            Título: <strong>{'{título}'} | POPTime</strong> (ou o título SEO do Studio)<br />
            URL: <strong>{host || 'site'}/{'{slug}'}</strong><br />
            Descrição: a do Studio; sem ela, a linha fina<br />
            Capítulos do guide: <strong>#cap-{'{n}'}</strong>
          </div>
          {!!missQ.count && <div className="tag soft" style={{ alignSelf: 'flex-start', height: 'auto', padding: '6px 10px', whiteSpace: 'normal' }}>{missQ.count} publicados sem descrição SEO própria (usam a linha fina)</div>}
          {site && (
            <div className="hrow">
              <a className="btn soft" href={`${site}/sitemap.xml`} target="_blank" rel="noreferrer">sitemap.xml</a>
              <a className="btn soft" href={`${site}/robots.txt`} target="_blank" rel="noreferrer">robots.txt</a>
            </div>
          )}
        </section>
      </div>
    </Shell>
  );
}
