import { Shell } from '@/components/painel/Shell';
import { FeedEditor, type FeedRow, type PollOpt } from '@/components/painel/admin/FeedEditor';
import { requireStage } from '@/lib/painel/session';
import { authClient } from '@/lib/painel/supabase';
import { can } from '@/lib/painel/admin';
import { isHex, toneFromColor, type ToneKey } from '@/lib/color';
import { pollInfo, type FeedSave, type PillCfg } from '@/lib/painel/admin-shared';
import { SEED_FEED } from '@/lib/content/seed';
import type { Format } from '@/lib/content/types';

/** Home e feed (admin.dc.html): ordem da edição, regras, cores, experiência do app, pílulas e coluna do desktop. */
export default async function Feed({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: k } = await params;
  const { member } = await requireStage(k, 'ok');
  const sb = await authClient(k);
  const nowIso = new Date().toISOString();

  const [contentsQ, slotsQ, settingsQ, placementQ, pollsQ, popularQ] = await Promise.all([
    sb.from('contents').select('id,title,format,tone,color_mode,cover_id,categories,toneHex:data->>toneHex,media:cover_id(dominant_color)')
      .eq('status', 'published').lte('published_at', nowIso).order('published_at', { ascending: false }).limit(40),
    sb.from('feed_slots').select('content_id,position,hidden,tone_override'),
    sb.from('settings').select('data').eq('id', 1).single(),
    sb.from('ad_placements').select('enabled,every_n,start_after').eq('key', 'feed').single(),
    sb.from('polls').select('key,kind,content_id,contents(title,format,status,data)').eq('kind', 'poll').order('created_at', { ascending: false }).limit(300),
    sb.from('popular').select('rank,contents(title)').order('rank').limit(5),
  ]);

  const slots = new Map((slotsQ.data || []).map((s) => [s.content_id as string, s]));
  type CRow = { id: string; title: string; format: Format; tone: ToneKey | null; toneHex: string | null; color_mode: string; categories: string[]; media: { dominant_color: string | null } | null };
  const rows: FeedRow[] = ((contentsQ.data || []) as unknown as CRow[]).map((c) => {
    const s = slots.get(c.id);
    return {
      id: c.id, title: c.title, format: c.format, cats: c.categories || [],
      tone: c.tone || 'graphite', toneHex: isHex(c.toneHex) ? c.toneHex : null, contentPreset: c.color_mode === 'preset',
      photoBg: c.media?.dominant_color ? toneFromColor(c.media.dominant_color).bg : null,
      position: typeof s?.position === 'number' ? s.position : null,
      hidden: !!s?.hidden, override: (s?.tone_override as ToneKey | null) || null,
    };
  });

  const sd = (settingsQ.data?.data || {}) as Record<string, unknown>;
  const pl = placementQ.data;
  const pinned = (sd.pinnedPoll as { key: string; title: string } | null) || null;
  type PRow = { key: string; content_id: string | null; contents: { title: string; format: Format; status: string; data: Record<string, unknown> } | null };
  const polls: PollOpt[] = ((pollsQ.data || []) as unknown as PRow[])
    .filter((p) => !p.contents || p.contents.status === 'published')
    .map((p) => { const i = pollInfo(p.key, p.contents, pinned); return { key: p.key, label: `${i.q} · ${i.where}`, q: i.q }; });

  const initial: FeedSave = {
    ids: rows.map((r) => r.id),
    fixed: Object.fromEntries(rows.filter((r) => r.position !== null).map((r) => [r.id, r.position as number])),
    hidden: rows.filter((r) => r.hidden).map((r) => r.id),
    tones: Object.fromEntries(rows.map((r) => [r.id, r.override])),
    adEvery: pl?.every_n || 4, adStartAfter: pl?.start_after || 4, feedAds: pl?.enabled !== false,
    pinGuide: sd.pinGuide !== false, mixFormats: sd.mixFormats !== false,
    colorMode: (['auto', 'preset', 'neutro'].includes(sd.colorMode as string) ? sd.colorMode : 'auto') as FeedSave['colorMode'],
    tintPercent: Number(sd.tintPercent ?? 30), hintSeconds: Number(sd.hintSeconds ?? 4),
    glass: sd.glass !== false, photoBlend: sd.photoBlend === true, toss: sd.toss !== false, desktopKeys: sd.desktopKeys !== false,
    pills: (Array.isArray(sd.pills) ? sd.pills : SEED_FEED.settings.pills) as PillCfg[],
    popularMode: sd.popularMode === 'manual' ? 'manual' : 'auto',
    popularManual: Array.isArray(sd.popularManual) ? (sd.popularManual as string[]) : [],
    pinnedPoll: pinned,
    noResultSuggestions: Array.isArray(sd.noResultSuggestions) ? (sd.noResultSuggestions as string[]) : [],
  };
  const popularAuto = ((popularQ.data || []) as unknown as { contents: { title: string } | null }[]).map((p) => p.contents?.title || '').filter(Boolean);

  return (
    <Shell k={k} member={member} current="feed" crumb="Painel" title="Home e feed">
      {contentsQ.error || settingsQ.error
        ? <div className="err" role="alert">Não foi possível carregar o feed.</div>
        : <FeedEditor k={k} rows={rows} initial={initial} polls={polls} popularAuto={popularAuto} canEdit={can(member.role, 'editor')} />}
    </Shell>
  );
}
