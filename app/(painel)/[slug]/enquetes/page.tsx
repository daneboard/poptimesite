import Link from 'next/link';
import { Shell } from '@/components/painel/Shell';
import { ActButton } from '@/components/painel/admin/ui';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { can } from '@/lib/painel/admin';
import { painelHref } from '@/lib/painel/key';
import { pollInfo } from '@/lib/painel/admin-shared';
import { alternarEnquete } from '../admin-actions';
import type { Format } from '@/lib/content/types';

type Row = {
  key: string; kind: 'poll' | 'reaction' | 'rating'; closed: boolean; closes_at: string | null; content_id: string | null;
  contents: { id: string; title: string; format: Format; status: string; data: Record<string, unknown> } | null;
  poll_counts: { count: number }[];
};
const KINDS: [string, string][] = [['', 'Enquetes e notas'], ['reacoes', 'Reações']];

/** Enquetes e votos (admin.dc.html): todas as votações do site com total real, encerrar/reabrir e a proteção contra abuso. */
export default async function Enquetes({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tipo?: string }> }) {
  const { slug: k } = await params;
  const tipo = (await searchParams).tipo === 'reacoes' ? 'reacoes' : '';
  const { member } = await requireStage(k, 'ok');
  const sb = await authClient(k);
  const [pollsQ, settingsQ] = await Promise.all([
    sb.from('polls').select('key,kind,closed,closes_at,content_id,contents(id,title,format,status,data),poll_counts(count)')
      .in('kind', tipo ? ['reaction'] : ['poll', 'rating']).order('created_at', { ascending: false }).limit(300),
    sb.from('settings').select('data').eq('id', 1).single(),
  ]);
  const pinned = ((settingsQ.data?.data || {}) as { pinnedPoll?: { key: string; title: string } | null }).pinnedPoll || null;
  const rows = ((pollsQ.data || []) as unknown as Row[])
    .map((p) => ({ ...p, total: p.poll_counts.reduce((a, b) => a + Number(b.count), 0), info: pollInfo(p.key, p.contents, pinned) }))
    .sort((a, b) => b.total - a.total);
  const fmt = new Intl.NumberFormat('pt-BR');
  const editor = can(member.role, 'editor');

  return (
    <Shell k={k} member={member} current="enquetes" crumb="Painel" title="Enquetes e votos">
      <div className="rise" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <section className="panel" style={{ flex: '2 1 420px', minWidth: 0 }}>
          <div className="hrow" style={{ justifyContent: 'space-between' }}>
            <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Enquetes e votações</h2>
            <div style={{ display: 'flex', gap: 6 }}>
              {KINDS.map(([x, l]) => (
                <Link key={x || 'p'} href={painelHref(k, 'enquetes') + (x ? '?tipo=' + x : '')} className={`chip${tipo === x ? ' on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>{l}</Link>
              ))}
            </div>
          </div>
          {pollsQ.error && <div className="err" role="alert">Não foi possível carregar as votações.</div>}
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead><tr><th>Pergunta</th><th>Onde aparece</th><th>Votos</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rows.map((p) => {
                  const draft = p.contents && p.contents.status !== 'published';
                  const [label, bg, fg] = p.closed ? ['Encerrada', '#ECE9E6', '#121014'] : draft ? ['Rascunho', '#ECE9E6', '#5F5A63'] : ['Aberta', '#DCF2E6', '#0E5232'];
                  return (
                    <tr key={p.key}>
                      <td style={{ fontWeight: 600 }}>
                        {p.contents ? <Link className="t" href={painelHref(k, `studio/${p.contents.id}`)}>{p.info.q}</Link> : p.info.q}
                        {p.kind === 'rating' && <span className="tag soft" style={{ marginLeft: 6 }}>nota</span>}
                      </td>
                      <td className="muted">{p.info.where}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt.format(p.total)}</td>
                      <td><span className="tag" style={{ background: bg, color: fg }}>{label}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        {editor && (
                          <ActButton action={alternarEnquete.bind(null, k, p.key, !p.closed)} ok={p.closed ? 'Votação reaberta.' : 'Votação encerrada: o resultado fica congelado.'}
                            confirm={p.closed ? undefined : 'Encerrar esta votação? Ninguém mais consegue votar; o resultado continua visível.'}>
                            {p.closed ? 'Reabrir' : 'Encerrar'}
                          </ActButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!rows.length && !pollsQ.error && <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: '28px 10px' }}>Nenhuma votação ainda. Elas nascem junto com os conteúdos no Studio.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>Números reais. Resultados são publicados como opinião de quem votou na POPTime, com período e total.</p>
        </section>
        <section className="panel" style={{ flex: '1 1 260px', minWidth: 0 }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Proteção contra abuso</h2>
          {[
            ['1 voto por aparelho', 'Sempre ativo. Votar de novo só troca o voto, não soma.', 'ativo'],
            ['Limite por rede', 'Sempre ativo. Freia rajadas de votos do mesmo IP.', 'ativo'],
            ['Alerta de pico', 'A cada 10 min. Vira um alerta em Comunidade, onde dá para anular os votos.', 'ativo'],
            ['Desafio invisível', 'Turnstile só em comportamento suspeito.', 'em breve'],
          ].map(([l, d, st]) => (
            <div key={l} className="rule" style={{ cursor: 'default' }}>
              <span><b>{l}</b><small>{d}</small></span>
              <span className="tag" style={{ background: st === 'ativo' ? '#DCF2E6' : '#ECE9E6', color: st === 'ativo' ? '#0E5232' : '#5F5A63' }}>{st}</span>
            </div>
          ))}
          <Link href={painelHref(k, 'comunidade')} className="btn soft" style={{ alignSelf: 'flex-start' }}>Ver alertas</Link>
        </section>
      </div>
    </Shell>
  );
}
