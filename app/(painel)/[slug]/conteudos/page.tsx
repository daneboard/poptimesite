import Link from 'next/link';
import { Shell } from '@/components/painel/Shell';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { painelHref } from '@/lib/painel/key';
import { FORMAT, FORMATS, isFormat } from '@/lib/studio/formats';
import { LinkButtons } from '@/components/painel/LinkButtons';

const ST: Record<string, [string, string, string]> = {
  published: ['Publicado', '#DCF2E6', '#0E5232'], scheduled: ['Agendado', '#121014', '#FFFFFF'],
  draft: ['Rascunho', '#ECE9E6', '#121014'], archived: ['Arquivado', '#DEDAD6', '#5F5A63'],
};
const STATUS_FILTERS: [string, string][] = [['', 'Todos'], ['draft', 'Rascunhos'], ['scheduled', 'Agendados'], ['published', 'Publicados']];

function when(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso), diff = Date.now() - d.getTime();
  if (diff > 0 && diff < 3600_000) return `há ${Math.max(1, Math.round(diff / 60_000))} min`;
  if (diff > 0 && diff < 86_400_000) return `há ${Math.round(diff / 3600_000)} h`;
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d);
}

interface Row {
  id: string; title: string; format: keyof typeof FORMAT; status: string; slug: string; updated_at: string; publish_at: string | null; published_at: string | null;
  content_authors: { position: number; authors: { name: string } | null }[];
}

/** Conteúdos (admin.dc.html): filtro por formato e status, busca por título e atalho para o Studio. */
export default async function Conteudos({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ f?: string; s?: string; q?: string }>;
}) {
  const { slug: k } = await params;
  const sp = await searchParams;
  const { member } = await requireStage(k, 'ok');
  const f = isFormat(sp.f) ? sp.f : '';
  const st = STATUS_FILTERS.some(([x]) => x === sp.s) ? sp.s || '' : '';
  const q = String(sp.q || '').trim().slice(0, 80);

  const sb = await authClient(k);
  let query = sb.from('contents')
    .select('id,title,format,status,slug,updated_at,publish_at,published_at,content_authors(position,authors(name))')
    .order('updated_at', { ascending: false }).limit(100);
  if (f) query = query.eq('format', f);
  if (st) query = query.eq('status', st);
  if (q) query = query.ilike('title', `%${q.replace(/[%_\\]/g, (c) => '\\' + c)}%`);
  const { data, error } = await query;
  const rows = (data || []) as unknown as Row[];

  // pageviews (cada card visto = 1, por sessão do leitor): 7 dias, total e tempo médio na tela
  const week = new Date(Date.now() - 6 * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const ids = rows.filter((r) => r.published_at).map((r) => r.id);
  const pvQ = ids.length ? await sb.from('content_views').select('content_id,day,views,ms').in('content_id', ids) : { data: [], error: null };
  const pv = new Map<string, { d7: number; all: number; ms: number }>();
  for (const x of (pvQ.data || []) as { content_id: string; day: string; views: number; ms: number }[]) {
    const o = pv.get(x.content_id) || { d7: 0, all: 0, ms: 0 };
    o.all += Number(x.views); o.ms += Number(x.ms);
    if (x.day >= week) o.d7 += Number(x.views);
    pv.set(x.content_id, o);
  }
  const num = (n: number) => n.toLocaleString('pt-BR');
  const secs = (o?: { all: number; ms: number }) => (o && o.all ? `${Math.round(o.ms / o.all / 1000)} s` : '—');

  const href = (o: { f?: string; s?: string }) => {
    const p = new URLSearchParams();
    const nf = o.f ?? f, ns = o.s ?? st;
    if (nf) p.set('f', nf);
    if (ns) p.set('s', ns);
    if (q) p.set('q', q);
    const qs = p.toString();
    return painelHref(k, 'conteudos') + (qs ? '?' + qs : '');
  };

  return (
    <Shell k={k} member={member} current="conteudos" crumb="Painel" title="Conteúdos" actions={
      <>
        <form className="search" role="search" action={painelHref(k, 'conteudos')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          {f && <input type="hidden" name="f" value={f} />}
          {st && <input type="hidden" name="s" value={st} />}
          <input type="search" name="q" defaultValue={q} placeholder="Buscar conteúdo pelo título…" aria-label="Buscar conteúdo" />
        </form>
        <Link href={painelHref(k, 'studio/novo')} className="btn ink">+ Novo conteúdo</Link>
      </>
    }>
      <section className="panel rise">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <Link href={href({ f: '' })} className={`chip${!f ? ' on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Todos</Link>
          {FORMATS.map(([x, def]) => (
            <Link key={x} href={href({ f: x })} className={`chip${f === x ? ' on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>{def.label}</Link>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {STATUS_FILTERS.map(([x, l]) => (
            <Link key={x || 'all'} href={href({ s: x })} className="tag" style={{ background: st === x ? '#121014' : '#ECE9E6', color: st === x ? '#FFFFFF' : '#121014', textDecoration: 'none', height: 28, padding: '0 12px' }}>{l}</Link>
          ))}
        </div>
        {error && <div className="err" role="alert">Não foi possível carregar os conteúdos.</div>}
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead><tr><th>Título</th><th>Formato</th><th>Autor</th><th>Status</th><th title="Cada card visto (50% da tela por 1 s) conta 1, uma vez por sessão do leitor">Pageviews · 7 dias</th><th>Total</th><th title="Tempo médio na tela por pageview (card + matéria aberta)">Tempo médio</th><th>Atualizado</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => {
                const s = ST[r.status] || ST.draft;
                const authors = r.content_authors.sort((a, b) => a.position - b.position).map((a) => a.authors?.name).filter(Boolean).join(' e ');
                return (
                  <tr key={r.id}>
                    <td><Link className="t" href={painelHref(k, `studio/${r.id}`)}>{r.title}</Link></td>
                    <td><span className="tag" style={{ background: '#ECE9E6', color: '#121014' }}>{FORMAT[r.format]?.label || r.format}</span></td>
                    <td>{authors || <span className="muted">—</span>}</td>
                    <td><span className="tag" style={{ background: s[1], color: s[2] }}>{s[0]}</span></td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{pvQ.error || !r.published_at ? <span className="muted">—</span> : num(pv.get(r.id)?.d7 || 0)}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }} className="muted">{pvQ.error || !r.published_at ? '—' : num(pv.get(r.id)?.all || 0)}</td>
                    <td className="muted">{pvQ.error ? '—' : secs(pv.get(r.id))}</td>
                    <td className="muted">{r.status === 'scheduled' ? 'para ' + when(r.publish_at) : when(r.updated_at)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                        {r.status === 'published' && r.slug && <LinkButtons slug={r.slug} compact />}
                        <Link href={painelHref(k, `studio/${r.id}`)} className="btn soft" style={{ height: 32, fontSize: 12 }}>Editar</Link>
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && !error && (
                <tr><td colSpan={9} className="muted" style={{ textAlign: 'center', padding: '28px 10px' }}>
                  {q || f || st ? 'Nada encontrado com esses filtros.' : 'Nenhum conteúdo ainda. Comece em “+ Novo conteúdo”.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>Pageview: cada card visto (50% da tela por 1 s) conta 1, uma vez por sessão do leitor; abrir a matéria do card não conta de novo. Conta todos os leitores, sem cookie. Cada formato abre no Studio com o mesmo modelo de blocos (card de feed, guide ou matéria).</p>
      </section>
    </Shell>
  );
}
