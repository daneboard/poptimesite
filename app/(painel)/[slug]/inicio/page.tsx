import Link from 'next/link';
import { Shell } from '@/components/painel/Shell';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { painelHref } from '@/lib/painel/key';
import { can } from '@/lib/painel/admin';
import { orderFeed } from '@/lib/content/feed';
import { FORMAT_LABEL, type Format } from '@/lib/content/types';
import { db } from '@/lib/supabase/server';

const nf = new Intl.NumberFormat('pt-BR');

/** Visão geral (admin.dc.html): números reais do banco, a home de hoje e as pendências. */
export default async function Inicio({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const { member } = await requireStage(k, 'ok');
  const sb = await authClient(k);
  const editor = can(member.role, 'editor');
  const nowIso = new Date().toISOString();
  const week = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const day7 = new Date(Date.now() - 6 * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const [feedQ, slotsQ, settingsQ, draftsQ, schedQ, pubQ, alertsQ, plQ, campQ, adQ, votesQ, pvQ] = await Promise.all([
    sb.from('contents').select('id,title,format').eq('status', 'published').lte('published_at', nowIso).order('published_at', { ascending: false }).limit(40),
    sb.from('feed_slots').select('content_id,position,hidden'),
    sb.from('settings').select('data').eq('id', 1).single(),
    sb.from('contents').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
    sb.from('contents').select('id', { count: 'exact', head: true }).eq('status', 'scheduled'),
    sb.from('contents').select('id', { count: 'exact', head: true }).eq('status', 'published').gte('published_at', week),
    editor ? sb.from('alerts').select('id', { count: 'exact', head: true }).eq('status', 'open') : Promise.resolve({ count: 0 }),
    sb.from('ad_placements').select('key,enabled'),
    sb.from('ad_campaigns').select('id,placements').eq('active', true).or(`starts_at.is.null,starts_at.lte.${nowIso}`).or(`ends_at.is.null,ends_at.gt.${nowIso}`),
    sb.from('ad_stats').select('impressions,clicks').gte('day', week.slice(0, 10)),
    // votos não ficam visíveis para a equipe (só contagens); o total vem com a chave de serviço
    db().from('votes').select('key', { count: 'exact', head: true }).gte('updated_at', week),
    sb.from('content_views').select('views,ms').gte('day', day7),
  ]);
  const pvRows = (pvQ.data || []) as { views: number; ms: number }[];
  const pvs = pvRows.reduce((a, r) => a + Number(r.views), 0);
  const pvMs = pvRows.reduce((a, r) => a + Number(r.ms), 0);

  const slots = new Map((slotsQ.data || []).map((s) => [s.content_id as string, s]));
  const sd = (settingsQ.data?.data || {}) as Record<string, unknown>;
  const fixed = new Map<string, number>();
  for (const [id, s] of slots) if (typeof s.position === 'number') fixed.set(id, s.position as number);
  const rows = ((feedQ.data || []) as { id: string; title: string; format: Format }[]).filter((r) => !slots.get(r.id)?.hidden);
  const today = orderFeed(rows, fixed, { pinGuide: sd.pinGuide !== false, mixFormats: sd.mixFormats !== false }).slice(0, 6);

  const imp = (adQ.data || []).reduce((a, r) => a + Number(r.impressions), 0);
  const off = (plQ.data || []).filter((p) => !p.enabled).length;
  const liveCamps = (campQ.data || []).length;

  const kpis: [string, string, string][] = [
    ['Pageviews', pvQ.error ? '—' : nf.format(pvs), 'últimos 7 dias · cada card visto = 1'],
    ['Tempo médio na tela', pvQ.error || !pvs ? '—' : `${Math.round(pvMs / pvs / 1000)} s`, 'por pageview · últimos 7 dias'],
    ['Votos e participações', votesQ.error ? '—' : nf.format(votesQ.count || 0), 'últimos 7 dias'],
    ['Conteúdos publicados', nf.format(pubQ.count || 0), 'últimos 7 dias'],
    ['Impressões de anúncio', nf.format(imp), 'últimos 7 dias'],
    ['Sessões vindas das redes', '—', 'no GA4 · Data API pendente'],
    ['Conclusão de guides', '—', 'no GA4 · Data API pendente'],
    ['Retenção D7', '—', 'no GA4 · Data API pendente'],
  ];
  const todo: [string, number, string][] = [
    ['Rascunhos para revisar', draftsQ.count || 0, 'conteudos?s=draft'],
    ['Agendados', schedQ.count || 0, 'conteudos?s=scheduled'],
    ...(editor ? [['Alertas de votos para moderar', alertsQ.count || 0, 'comunidade'] as [string, number, string]] : []),
    ['Espaço publicitário desligado', off, 'publicidade'],
    ...(liveCamps ? [] : [['Nenhuma campanha no ar', 1, 'publicidade'] as [string, number, string]]),
  ];

  return (
    <Shell k={k} member={member} current="inicio" crumb="Painel" title="Visão geral">
      <div className="rise" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
        {kpis.map(([label, v, sub]) => (
          <div key={label} className="kpi">
            <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
            <span className="d" style={{ fontSize: 38, lineHeight: 1 }}>{v}</span>
            <span className="muted" style={{ fontSize: 11 }}>{sub}</span>
          </div>
        ))}
      </div>
      <div className="rise" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <section className="panel" style={{ flex: '2 1 380px', minWidth: 0 }}>
          <div className="hrow" style={{ justifyContent: 'space-between' }}>
            <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Home de hoje</h2>
            <Link href={painelHref(k, 'feed')} className="btn soft">Ordenar feed</Link>
          </div>
          {today.map((f, i) => (
            <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0', borderBottom: '1px solid #ECE9E6' }}>
              <span className="d" style={{ width: 24, fontSize: 20 }}>{i + 1}</span>
              <span className="tag soft">{FORMAT_LABEL[f.format]}</span>
              <Link href={painelHref(k, `studio/${f.id}`)} className="t" style={{ flex: 1, fontSize: 14, fontWeight: 600, color: '#121014', textDecoration: 'none' }}>{f.title}</Link>
            </div>
          ))}
          {!today.length && <div className="muted" style={{ fontSize: 14 }}>Nada publicado ainda. Comece em Conteúdos → “+ Novo conteúdo”.</div>}
        </section>
        <section className="panel" style={{ flex: '1 1 260px', minWidth: 0 }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Pendências</h2>
          {todo.map(([label, n, href]) => (
            <Link key={label} href={painelHref(k, href)} style={{ background: '#F4F3F1', borderRadius: 14, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, color: '#121014', textDecoration: 'none', opacity: n ? 1 : 0.5 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
              <span className="tag brand">{n}</span>
            </Link>
          ))}
          <h3 style={{ margin: '6px 0 0', fontSize: 14 }}>Rituais desta semana</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}><span className="tag soft">SEG pauta</span><span className="tag soft">QUA opinião</span><span className="tag soft">SEX versus</span><span className="tag soft">DOM carta</span></div>
        </section>
      </div>
    </Shell>
  );
}
