'use client';
import { useState } from 'react';
import { MediaField } from '@/components/painel/media/MediaField';
import type { MediaPick } from '@/lib/studio/media-types';
import { AD_KINDS, AD_PLACEMENTS, type Campaign, type PlacementKey } from '@/lib/painel/admin-shared';
import { apagarCampanha, salvarCampanha, salvarEspaco } from '@/app/(painel)/[slug]/admin-actions';
import { Rule, Stepper, Toggle, useAct } from './ui';

export interface PlacementView { key: PlacementKey; enabled: boolean }
export interface CampaignView extends Campaign { id: string; media?: MediaPick; stats: { imp: number; clicks: number } }

const NAME = Object.fromEntries(AD_PLACEMENTS.map((p) => [p.key, p.name])) as Record<PlacementKey, string>;
const KIND = Object.fromEntries(AD_KINDS) as Record<Campaign['kind'], string>;
const nf = new Intl.NumberFormat('pt-BR');

/** ISO ↔ campo datetime-local no horário de São Paulo (UTC−3, sem horário de verão). */
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 16) : '');
const fromLocal = (v: string) => (v ? new Date(v + ':00-03:00').toISOString() : null);
const day = (iso: string | null) => (iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(new Date(iso)) : '');

const empty = (): Campaign & { media?: MediaPick } => ({
  name: '', advertiser: '', kind: 'image', mediaId: null, html: '', href: '', placements: ['feed'], weight: 1, active: true, startsAt: null, endsAt: null,
});

export function AdsEditor({ k, placements, campaigns, canEdit }: { k: string; placements: PlacementView[]; campaigns: CampaignView[]; canEdit: boolean }) {
  const { run, pending } = useAct();
  const [form, setForm] = useState<(Campaign & { media?: MediaPick }) | null>(null);
  const enabled = new Map(placements.map((p) => [p.key, p.enabled]));
  const now = Date.now();
  const live = (c: CampaignView) => c.active && (!c.startsAt || Date.parse(c.startsAt) <= now) && (!c.endsAt || Date.parse(c.endsAt) > now);

  const save = async () => {
    if (!form) return;
    const { media, ...c } = form;
    void media;
    const ok = await run(() => salvarCampanha(k, c), form.id ? 'Campanha salva.' : 'Campanha criada. Já entra na rotação do site.');
    if (ok) setForm(null);
  };
  const set = <K extends keyof Campaign>(key: K, v: Campaign[K]) => setForm((f) => (f ? { ...f, [key]: v } : f));
  const slot = AD_PLACEMENTS.find((p) => p.key === form?.placements[0])?.slot || 'adFeed';

  return (
    <>
      <section className="panel rise">
        <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Espaços publicitários</h2>
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead><tr><th>Espaço</th><th>Arquivo ideal</th><th>Onde</th><th>No ar agora</th><th>Ativo</th></tr></thead>
            <tbody>
              {AD_PLACEMENTS.map((p) => {
                const n = campaigns.filter((c) => live(c) && c.placements.includes(p.key)).length;
                const on = enabled.get(p.key) !== false;
                return (
                  <tr key={p.key}>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td className="muted">{p.size}</td>
                    <td className="muted">{p.where}</td>
                    <td><span className="tag soft">{n ? `${n} ${n === 1 ? 'campanha' : 'campanhas'}` : 'nenhuma (fica vazio)'}</span></td>
                    <td><Toggle on={on} label={`Ativar ${p.name}`} disabled={!canEdit || pending}
                      onChange={(v) => run(() => salvarEspaco(k, p.key, v), v ? `${p.name}: ligado.` : `${p.name}: desligado. Some do site em instantes.`)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          A posição do anúncio na matéria e no guide é escolhida no Studio (bloco “Publicidade”); a cadência do feed fica em Home e feed.
          Capítulos do guide não contam como nova pageview. Tags de terceiros só rodam depois do consentimento do leitor, isoladas.
        </p>
      </section>

      <section className="panel rise">
        <div className="hrow" style={{ justifyContent: 'space-between' }}>
          <h2 className="d" style={{ margin: 0, fontSize: 24 }}>Campanhas</h2>
          {canEdit && !form && <button type="button" className="btn ink" onClick={() => setForm(empty())}>+ Nova campanha</button>}
        </div>

        {form && (
          <div className="card2" style={{ flexDirection: 'column', alignItems: 'stretch', background: '#FFFFFF', boxShadow: 'inset 0 0 0 2px #121014', gap: 12 }}>
            <div className="d" style={{ fontSize: 20 }}>{form.id ? 'Editar campanha' : 'Nova campanha'}</div>
            <div className="grid2">
              <label className="field">Nome<input className="input" value={form.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Lançamento do álbum" /></label>
              <label className="field">Anunciante<input className="input" value={form.advertiser} maxLength={80} onChange={(e) => set('advertiser', e.target.value)} placeholder="Opcional" /></label>
            </div>
            <div className="field">Tipo
              <div className="hrow">
                {AD_KINDS.map(([x, l]) => <button key={x} type="button" className={`chip${form.kind === x ? ' on' : ''}`} onClick={() => set('kind', x)}>{l}</button>)}
              </div>
            </div>
            <div className="field">Onde aparece
              <div className="hrow">
                {AD_PLACEMENTS.map((p) => {
                  const on = form.placements.includes(p.key);
                  return <button key={p.key} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on}
                    onClick={() => set('placements', on ? form.placements.filter((x) => x !== p.key) : [...form.placements, p.key])}>{p.name}</button>;
                })}
              </div>
            </div>
            {form.kind === 'image' && (
              <div style={{ maxWidth: 360 }}>
                <MediaField slot={slot} label={`Imagem, GIF ou vídeo · formato de ${NAME[form.placements[0] || 'feed']}`} value={form.media}
                  onChange={(m) => setForm((f) => (f ? { ...f, media: m, mediaId: m?.$media || null } : f))} />
                {form.placements.length > 1 && <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>A imagem é recortada para o primeiro espaço marcado; nos outros (e em GIF/vídeo, que não têm recorte) ela é ajustada ao espaço. Para recortes diferentes, crie uma campanha por espaço.</p>}
              </div>
            )}
            {form.kind === 'html' && (
              <label className="field">Tag do anúncio (HTML)
                <textarea className="input" value={form.html} onChange={(e) => set('html', e.target.value)} rows={5} placeholder="<script>…</script> fornecido pela rede de anúncios" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }} />
                <small className="muted" style={{ fontWeight: 400 }}>Roda num iframe isolado, só para quem aceitou os cookies.</small>
              </label>
            )}
            {form.kind === 'house' && <p className="muted" style={{ margin: 0, fontSize: 13 }}>Anúncio da casa: mostra o nome da campanha no espaço, sem imagem. Bom para chamadas internas.</p>}
            {form.kind !== 'html' && (
              <label className="field">Link (https://)<input className="input" value={form.href} onChange={(e) => set('href', e.target.value)} placeholder="https://…" inputMode="url" /></label>
            )}
            <div className="grid2">
              <div className="field">Começa (horário de Brasília)
                <input type="datetime-local" className="input" value={toLocal(form.startsAt)} onChange={(e) => set('startsAt', fromLocal(e.target.value))} aria-label="Começa" />
                <small className="muted" style={{ fontWeight: 400 }}>{form.startsAt ? <button type="button" className="linkbtn" onClick={() => set('startsAt', null)}>Começar agora (limpar data)</button> : 'Vazio: entra no ar assim que salvar.'}</small>
              </div>
              <div className="field">Termina
                <label className="check" style={{ fontWeight: 500 }}>
                  <input type="checkbox" checked={!form.endsAt} onChange={(e) => set('endsAt', e.target.checked ? null : fromLocal(toLocal(new Date(Date.now() + 30 * 86_400_000).toISOString())))} />
                  Sem data de término
                </label>
                {form.endsAt
                  ? <input type="datetime-local" className="input" value={toLocal(form.endsAt)} onChange={(e) => set('endsAt', fromLocal(e.target.value))} aria-label="Termina" />
                  : <small className="muted" style={{ fontWeight: 400 }}>Fica no ar até você pausar ou apagar.</small>}
              </div>
            </div>
            <div className="hrow" style={{ justifyContent: 'space-between' }}>
              <span className="rule" style={{ width: 'auto', padding: 0 }}><span><b>Peso na rotação</b><small>Com duas campanhas no mesmo espaço, peso 3 aparece 3× mais que peso 1</small></span></span>
              <Stepper label="Peso" value={form.weight} min={1} max={10} unit="×" onChange={(v) => set('weight', v)} />
            </div>
            <Rule label="Ativa" desc="Desligue para pausar sem apagar" on={form.active} onChange={(v) => set('active', v)} />
            <div className="hrow" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn soft" onClick={() => setForm(null)} disabled={pending}>Cancelar</button>
              <button type="button" className="btn ink" onClick={save} disabled={pending}>{pending ? 'Salvando…' : 'Salvar campanha'}</button>
            </div>
          </div>
        )}

        {campaigns.map((c) => (
          <div key={c.id} className="card2">
            <div style={{ flex: 1, minWidth: 240 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{c.name}{c.advertiser && <span className="muted" style={{ fontWeight: 500 }}> · {c.advertiser}</span>}</div>
              <div className="hrow" style={{ marginTop: 6, gap: 6 }}>
                <span className="tag" style={live(c) ? { background: '#DCF2E6', color: '#0E5232' } : { background: '#ECE9E6', color: '#5F5A63' }}>{live(c) ? 'no ar' : c.active ? 'fora do período' : 'pausada'}</span>
                <span className="tag soft">{KIND[c.kind] || c.kind}</span>
                {c.placements.map((p) => <span key={p} className="tag soft">{NAME[p]}</span>)}
                {(c.startsAt || c.endsAt) && <span className="muted" style={{ fontSize: 12 }}>{day(c.startsAt) || 'agora'} → {day(c.endsAt) || 'sem término'}</span>}
              </div>
            </div>
            <div className="muted" style={{ fontSize: 12, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              30 dias: {nf.format(c.stats.imp)} impressões · {nf.format(c.stats.clicks)} cliques
              {c.stats.imp > 0 && <> · CTR {(100 * c.stats.clicks / c.stats.imp).toFixed(1)}%</>}
            </div>
            {canEdit && (
              <div className="hrow">
                <button type="button" className="btn soft" style={{ height: 32, fontSize: 12, background: '#FFFFFF' }} onClick={() => setForm({ ...c })}>Editar</button>
                <button type="button" className="btn soft" style={{ height: 32, fontSize: 12, background: '#FFFFFF' }} disabled={pending}
                  onClick={() => window.confirm(`Apagar a campanha “${c.name}”? As estatísticas dela também somem.`) && run(() => apagarCampanha(k, c.id), 'Campanha apagada.')}>Apagar</button>
              </div>
            )}
          </div>
        ))}
        {!campaigns.length && !form && <div className="muted" style={{ padding: 20, textAlign: 'center', fontSize: 14 }}>Nenhuma campanha. Sem campanha, os espaços ficam vazios (sem anúncio).</div>}
      </section>
    </>
  );
}
