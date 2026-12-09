import { Shell } from '@/components/painel/Shell';
import { AdsEditor, type CampaignView, type PlacementView } from '@/components/painel/admin/AdsEditor';
import { PainelProvider } from '@/components/painel/media/ctx';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { can } from '@/lib/painel/admin';
import { picksById } from '@/lib/studio/store';
import type { PlacementKey } from '@/lib/painel/admin-shared';

/** Publicidade (admin.dc.html): espaços com liga/desliga e campanhas (casa, imagem ou tag de terceiros). */
export default async function Publicidade({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const { member } = await requireStage(k, 'ok');
  const sb = await authClient(k);
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const [plQ, cQ, stQ] = await Promise.all([
    sb.from('ad_placements').select('key,enabled'),
    sb.from('ad_campaigns').select('id,name,advertiser,kind,media_id,html,href,placements,weight,active,starts_at,ends_at').order('created_at', { ascending: false }),
    sb.from('ad_stats').select('campaign_id,impressions,clicks').gte('day', since),
  ]);
  const stats = new Map<string, { imp: number; clicks: number }>();
  for (const r of stQ.data || []) {
    const s = stats.get(r.campaign_id as string) || { imp: 0, clicks: 0 };
    s.imp += Number(r.impressions); s.clicks += Number(r.clicks);
    stats.set(r.campaign_id as string, s);
  }
  const media = await picksById(sb, (cQ.data || []).map((c) => c.media_id as string | null));
  const campaigns: CampaignView[] = (cQ.data || []).map((c) => ({
    id: c.id as string, name: c.name as string, advertiser: (c.advertiser as string) || '', kind: c.kind as CampaignView['kind'],
    mediaId: (c.media_id as string) || null, media: c.media_id ? media.get(c.media_id as string) : undefined,
    html: (c.html as string) || '', href: (c.href as string) || '', placements: c.placements as PlacementKey[],
    weight: c.weight as number, active: c.active as boolean, startsAt: (c.starts_at as string) || null, endsAt: (c.ends_at as string) || null,
    stats: stats.get(c.id as string) || { imp: 0, clicks: 0 },
  }));
  const placements: PlacementView[] = (plQ.data || []).map((p) => ({ key: p.key as PlacementKey, enabled: p.enabled as boolean }));

  return (
    <Shell k={k} member={member} current="publicidade" crumb="Painel" title="Publicidade">
      <PainelProvider k={k} role={member.role}>
        {plQ.error || cQ.error
          ? <div className="err" role="alert">Não foi possível carregar a publicidade.</div>
          : <AdsEditor k={k} placements={placements} campaigns={campaigns} canEdit={can(member.role, 'editor')} />}
      </PainelProvider>
    </Shell>
  );
}
