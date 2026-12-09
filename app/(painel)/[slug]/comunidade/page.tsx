import Link from 'next/link';
import { Shell } from '@/components/painel/Shell';
import { ActButton } from '@/components/painel/admin/ui';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { can } from '@/lib/painel/admin';
import { painelHref } from '@/lib/painel/key';
import { pollInfo } from '@/lib/painel/admin-shared';
import { resolverAlerta } from '../admin-actions';
import type { Format } from '@/lib/content/types';

type Alert = {
  id: string; kind: string; poll_key: string | null; status: 'open' | 'dismissed' | 'voided'; created_at: string;
  detail: { ip?: string; votes?: number; from?: string; to?: string };
  polls: { content_id: string | null; contents: { title: string; format: Format; data: Record<string, unknown> } | null } | null;
};
const TABS: [string, string][] = [['alertas', 'Denúncias e alertas'], ['pautas', 'Sugestões de pauta'], ['comentarios', 'Comentários']];
const hm = (iso?: string) => iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '—';

/** Comunidade (admin.dc.html): alertas de pico de votos com "anular votos". Pautas e comentários chegam depois. */
export default async function Comunidade({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { slug: k } = await params;
  const q = (await searchParams).aba;
  const aba = TABS.some(([x]) => x === q) ? q! : 'alertas';
  const { member } = await requireStage(k, 'ok');
  const editor = can(member.role, 'editor');
  const sb = await authClient(k);
  const { data, error } = editor
    ? await sb.from('alerts').select('id,kind,poll_key,status,created_at,detail,polls(content_id,contents(title,format,data))').order('created_at', { ascending: false }).limit(100)
    : { data: [], error: null };
  const all = (data || []) as unknown as Alert[];
  const open = all.filter((a) => a.status === 'open');
  const done = all.filter((a) => a.status !== 'open').slice(0, 20);

  const item = (a: Alert) => {
    const i = a.poll_key ? pollInfo(a.poll_key, a.polls?.contents || null) : { q: 'Votação', where: '' };
    return (
      <div key={a.id} className="card2">
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Pico de {a.detail.votes ?? '?'} votos da mesma rede em “{i.q}”</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
            {i.where} · entre {hm(a.detail.from)} e {hm(a.detail.to)} · rede {String(a.detail.ip || '').slice(0, 8) || '—'}
            {a.status !== 'open' && <> · {a.status === 'voided' ? 'votos anulados' : 'dispensado'}</>}
          </div>
        </div>
        {a.status === 'open' && (
          <>
            <ActButton className="btn ink" action={resolverAlerta.bind(null, k, a.id, 'anular')} ok="Votos anulados." confirm="Anular os votos dessa rede nessa janela? Não dá para desfazer." style={{ height: 34, fontSize: 13 }}>Anular votos</ActButton>
            <ActButton action={resolverAlerta.bind(null, k, a.id, 'dispensar')} ok="Alerta dispensado." style={{ height: 34, fontSize: 13 }}>Dispensar</ActButton>
          </>
        )}
      </div>
    );
  };

  return (
    <Shell k={k} member={member} current="comunidade" crumb="Painel" title="Comunidade">
      <section className="panel rise">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TABS.map(([x, l]) => (
            <Link key={x} href={painelHref(k, 'comunidade') + (x === 'alertas' ? '' : '?aba=' + x)} className={`chip${aba === x ? ' on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
              {l}{x === 'alertas' ? ` · ${open.length}` : ''}
            </Link>
          ))}
        </div>
        {aba === 'alertas' ? (
          <>
            {!editor && <div className="muted" style={{ fontSize: 14 }}>Só editores veem os alertas.</div>}
            {error && <div className="err" role="alert">Não foi possível carregar os alertas.</div>}
            {editor && !open.length && !error && <div className="muted" style={{ padding: 20, textAlign: 'center', fontSize: 14 }}>Tudo moderado por aqui.</div>}
            {open.map(item)}
            {!!done.length && <><div style={{ fontSize: 14, fontWeight: 700, marginTop: 8 }}>Resolvidos</div>{done.map(item)}</>}
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>O detector roda a cada 10 min e avisa quando uma mesma rede vota demais em pouco tempo. “Anular votos” tira esses votos da contagem.</p>
          </>
        ) : (
          <div className="muted" style={{ padding: 20, textAlign: 'center', fontSize: 14, lineHeight: 1.5 }}>
            {aba === 'pautas' ? 'Sugestões de pauta dos leitores' : 'Comentários'} ainda não existem no site.<br />Quando o recurso entrar, a moderação aparece aqui.
          </div>
        )}
      </section>
    </Shell>
  );
}
