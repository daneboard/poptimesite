'use server';
import { headers } from 'next/headers';
import { db } from '@/lib/supabase/server';
import { need, patchSettings, readSettings, refreshSite } from '@/lib/painel/admin';
import { isUuid } from '@/lib/studio/store';
import { cleanReactions, slugify } from '@/lib/studio/formats';
import { adminKey } from '@/lib/painel/key';
import {
  AD_KINDS, PILLS_MAX, clamp, isPillKey, pillsOf, isPlacement, isTone, type Campaign, type FeedSave, type PlacementKey, type Result,
} from '@/lib/painel/admin-shared';
import type { Role } from '@/lib/painel/roles';

const txt = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const fail = (error: string): Result => ({ error });

// ---------------------------------------------------------------- Home e feed

export async function salvarFeed(k: string, p: FeedSave): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  if (!p || !Array.isArray(p.ids)) return fail('Dados inválidos.');
  const ids = p.ids.filter(isUuid).slice(0, 200);
  const known = new Set(ids);
  const hidden = new Set((p.hidden || []).filter((id) => known.has(id)));

  // ordem/ocultos/cor por card: zera os da tela e grava só o que difere do automático
  const rows = ids.map((id) => {
    const pos = p.fixed?.[id];
    const tone = p.tones?.[id];
    return {
      content_id: id,
      position: typeof pos === 'number' && pos >= 0 && pos < 500 ? Math.round(pos) : null,
      hidden: hidden.has(id),
      tone_override: isTone(tone) ? tone : null,
    };
  }).filter((r) => r.position !== null || r.hidden || r.tone_override);
  if (ids.length) {
    const del = await t.sb.from('feed_slots').delete().in('content_id', ids);
    if (del.error) return fail('Não foi possível gravar a ordem: ' + del.error.message);
  }
  if (rows.length) {
    const ins = await t.sb.from('feed_slots').insert(rows);
    if (ins.error) return fail('Não foi possível gravar a ordem: ' + ins.error.message);
  }

  const pl = await t.sb.from('ad_placements').update({
    every_n: clamp(p.adEvery, 2, 20, 4), start_after: clamp(p.adStartAfter, 1, 20, 4), enabled: !!p.feedAds, updated_at: new Date().toISOString(),
  }).eq('key', 'feed');
  if (pl.error) return fail('Não foi possível gravar a cadência de anúncios.');

  // pílulas = editorias (criadas e removidas aqui), cada uma uma vez; "Para você" sempre existe
  const seen = new Set<string>();
  const pills = (p.pills || []).filter((x) => isPillKey(x?.key) && !seen.has(x.key) && seen.add(x.key))
    .slice(0, PILLS_MAX)
    .map((x) => ({ key: x.key, label: txt(x.label, 24) || x.key, visible: x.key === 'all' ? true : !!x.visible }));
  if (!seen.has('all')) pills.unshift({ key: 'all', label: 'Para você', visible: true });
  // editoria removida: sai também dos conteúdos marcados com ela
  const before = pillsOf(await readSettings(t.sb)).map((x) => x.key);
  for (const gone of before.filter((x) => x !== 'all' && !seen.has(x))) {
    const { data: tagged } = await t.sb.from('contents').select('id,categories').contains('categories', [gone]).limit(2000);
    for (const c of (tagged || []) as { id: string; categories: string[] }[]) {
      const up = await t.sb.from('contents').update({ categories: c.categories.filter((x) => x !== gone) }).eq('id', c.id);
      if (up.error) return fail('Não foi possível tirar a editoria removida dos conteúdos: ' + up.error.message);
    }
  }

  let pinnedPoll: { key: string; title: string } | null = null;
  if (p.pinnedPoll?.key) {
    const { data } = await t.sb.from('polls').select('key,kind').eq('key', String(p.pinnedPoll.key)).maybeSingle();
    if (!data || data.kind !== 'poll') return fail('A enquete fixada não existe mais.');
    pinnedPoll = { key: data.key as string, title: txt(p.pinnedPoll.title, 120) || 'Enquete' };
  }

  const err = await patchSettings(t.sb, {
    pinGuide: !!p.pinGuide, mixFormats: !!p.mixFormats,
    colorMode: ['auto', 'preset', 'neutro'].includes(p.colorMode) ? p.colorMode : 'auto',
    tintPercent: clamp(p.tintPercent, 10, 60, 30), hintSeconds: clamp(p.hintSeconds, 2, 15, 4),
    glass: !!p.glass, photoBlend: !!p.photoBlend, toss: !!p.toss, desktopKeys: !!p.desktopKeys,
    pills,
    popularMode: p.popularMode === 'manual' ? 'manual' : 'auto',
    popularManual: [...new Set((p.popularManual || []).filter(isUuid))].slice(0, 5),
    pinnedPoll,
    noResultSuggestions: [...new Set((p.noResultSuggestions || []).map((x) => txt(x, 24)).filter(Boolean))].slice(0, 8),
  });
  if (err) return fail('Não foi possível gravar as configurações: ' + err);
  refreshSite();
  return { ok: true };
}

// ---------------------------------------------------------------- Enquetes

export async function alternarEnquete(k: string, key: string, closed: boolean): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  const { data, error } = await t.sb.from('polls').update({ closed: !!closed }).eq('key', String(key)).select('content_id').maybeSingle();
  if (error || !data) return fail('Não foi possível mudar a enquete.');
  refreshSite(data.content_id ? 'content:' + data.content_id : 'feed');
  return { ok: true };
}

// ---------------------------------------------------------------- Comunidade (alertas)

export async function resolverAlerta(k: string, id: string, acao: 'anular' | 'dispensar'): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  if (!isUuid(id)) return fail('Alerta inválido.');
  const { data: a } = await t.sb.from('alerts').select('id,poll_key,detail,status').eq('id', id).maybeSingle();
  if (!a || a.status !== 'open') return fail('Esse alerta já foi resolvido.');
  let note: string | undefined;
  if (acao === 'anular') {
    const d = (a.detail || {}) as { ip?: string; from?: string; to?: string };
    if (!a.poll_key || !d.from || !d.to) return fail('Alerta sem janela de votos para anular.');
    // margem de 1 min dos dois lados: a janela é por minuto no detector
    const from = new Date(new Date(d.from).getTime() - 60_000).toISOString();
    const to = new Date(new Date(d.to).getTime() + 60_000).toISOString();
    const { data: n, error } = await t.sb.rpc('void_votes', { p_key: a.poll_key, p_from: from, p_to: to, p_ip: d.ip || null });
    if (error) return fail('Não foi possível anular os votos.');
    note = `${n ?? 0} votos anulados.`;
  }
  const { error } = await t.sb.from('alerts').update({ status: acao === 'anular' ? 'voided' : 'dismissed' }).eq('id', id);
  if (error) return fail('Não foi possível atualizar o alerta.');
  refreshSite();
  return { ok: true, note };
}

// ---------------------------------------------------------------- Publicidade

export async function salvarEspaco(k: string, key: string, enabled: boolean, afterChapter?: number): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  if (!isPlacement(key)) return fail('Espaço inválido.');
  const patch: Record<string, unknown> = { enabled: !!enabled, updated_at: new Date().toISOString() };
  if (key === 'guide_chapter' && afterChapter != null) patch.after_chapter = clamp(afterChapter, 1, 12, 3);
  const { error } = await t.sb.from('ad_placements').update(patch).eq('key', key);
  if (error) return fail('Não foi possível mudar o espaço.');
  refreshSite();
  return { ok: true };
}

export async function salvarCampanha(k: string, c: Campaign): Promise<Result & { id?: string }> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  const name = txt(c?.name, 80);
  if (!name) return fail('Dê um nome à campanha.');
  const kind = AD_KINDS.some(([x]) => x === c.kind) ? c.kind : 'house';
  const placements = [...new Set((c.placements || []).filter(isPlacement))] as PlacementKey[];
  if (!placements.length) return fail('Escolha pelo menos um espaço.');
  const href = String(c.href || '').trim();
  if (href && !/^https:\/\/[^\s"'<>]+$/.test(href)) return fail('O link precisa começar com https://');
  const html = kind === 'html' ? String(c.html || '').slice(0, 20_000) : null;
  if (kind === 'html' && !html?.trim()) return fail('Cole a tag do anúncio.');
  const mediaId = kind === 'image' && isUuid(c.mediaId) ? c.mediaId : null;
  if (kind === 'image' && !mediaId) return fail('Escolha a imagem do anúncio.');
  const date = (v: string | null) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
  const startsAt = date(c.startsAt), endsAt = date(c.endsAt);
  if (startsAt && endsAt && endsAt <= startsAt) return fail('O fim precisa ser depois do início.');
  const row = {
    name, advertiser: txt(c.advertiser, 80) || null, kind, media_id: mediaId, html, href: href || null, placements,
    weight: clamp(c.weight, 1, 100, 1), active: !!c.active, starts_at: startsAt, ends_at: endsAt, updated_at: new Date().toISOString(),
  };
  const q = c.id && isUuid(c.id)
    ? t.sb.from('ad_campaigns').update(row).eq('id', c.id).select('id').single()
    : t.sb.from('ad_campaigns').insert(row).select('id').single();
  const { data, error } = await q;
  if (error || !data) return fail('Não foi possível salvar a campanha.');
  refreshSite();
  return { ok: true, id: data.id as string };
}

export async function apagarCampanha(k: string, id: string): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  if (!isUuid(id)) return fail('Campanha inválida.');
  const { error } = await t.sb.from('ad_campaigns').delete().eq('id', id);
  if (error) return fail('Não foi possível apagar.');
  refreshSite();
  return { ok: true };
}

// ---------------------------------------------------------------- Autores e equipe

export async function salvarAutor(k: string, a: { id: string; name: string; roleLabel: string; bio: string; avatarId: string | null }): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  if (!isUuid(a?.id)) return fail('Autor inválido.');
  const name = txt(a.name, 60);
  if (!name) return fail('O nome não pode ficar vazio.');
  const { error } = await t.sb.from('authors').update({
    name, role_label: txt(a.roleLabel, 60) || null, bio: String(a.bio || '').trim().slice(0, 400) || null,
    avatar_id: isUuid(a.avatarId) ? a.avatarId : null,
  }).eq('id', a.id);
  if (error) return fail('Não foi possível salvar o autor.');
  refreshSite();
  return { ok: true };
}

export async function criarAutorEquipe(k: string, name: string): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  const n = txt(name, 60);
  if (!n) return fail('Digite o nome.');
  const base = slugify(n) || 'autor';
  const { data: taken } = await t.sb.from('authors').select('slug').like('slug', base + '%');
  const used = new Set((taken || []).map((x) => x.slug as string));
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  const { error } = await t.sb.from('authors').insert({ name: n, slug });
  if (error) return fail('Não foi possível criar o autor.');
  return { ok: true };
}

const ROLES: Role[] = ['admin', 'editor', 'colunista'];

export async function mudarMembro(k: string, userId: string, patch: { role?: Role; authorId?: string | null; name?: string }): Promise<Result> {
  const t = await need(k, 'admin');
  if ('error' in t) return t;
  if (!isUuid(userId)) return fail('Pessoa inválida.');
  const row: Record<string, unknown> = {};
  if (patch.role !== undefined) {
    if (!ROLES.includes(patch.role)) return fail('Papel inválido.');
    if (userId === t.member.id && patch.role !== 'admin') return fail('Você não pode tirar o próprio acesso de admin.');
    row.role = patch.role;
  }
  if (patch.authorId !== undefined) row.author_id = isUuid(patch.authorId) ? patch.authorId : null;
  if (patch.name !== undefined) row.display_name = txt(patch.name, 60) || null;
  const { error } = await t.sb.from('profiles').update(row).eq('id', userId);
  if (error) return fail('Não foi possível atualizar.');
  return { ok: true };
}

export async function removerMembro(k: string, userId: string): Promise<Result> {
  const t = await need(k, 'admin');
  if ('error' in t) return t;
  if (!isUuid(userId)) return fail('Pessoa inválida.');
  if (userId === t.member.id) return fail('Você não pode remover a si mesmo.');
  const { error } = await t.sb.from('profiles').delete().eq('id', userId);
  if (error) return fail('Não foi possível remover.');
  return { ok: true, note: 'Acesso removido na hora: a conta continua existindo, mas o painel deixa de abrir para ela.' };
}

export async function convidarMembro(k: string, email: string, name: string, role: Role): Promise<Result> {
  const t = await need(k, 'admin');
  if ('error' in t) return t;
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 200) return fail('E-mail inválido.');
  if (!ROLES.includes(role)) return fail('Papel inválido.');
  const key = adminKey();
  if (!key) return fail('Painel sem caminho configurado.');
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const site = process.env.NEXT_PUBLIC_SITE_URL || (host ? `https://${host}` : '');
  const redirectTo = new URL(`/${key}/definir-senha`, site).toString();

  const admin = db();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(e, { redirectTo });
  let userId = data?.user?.id;
  let note = 'Convite enviado. A pessoa define a senha pelo link do e-mail e, no primeiro login, cadastra o Google Authenticator.';
  if (error) {
    // já tem conta: só dá o papel
    if (!/already|registered|exists/i.test(error.message)) return fail('O convite falhou: ' + error.message);
    for (let page = 1; page < 20 && !userId; page++) {
      const { data: l } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      userId = l?.users.find((u) => u.email?.toLowerCase() === e)?.id;
      if (!l || l.users.length < 200) break;
    }
    if (!userId) return fail('Essa conta já existe, mas não foi encontrada.');
    note = 'Essa pessoa já tinha conta: o acesso ao painel foi liberado.';
  }
  const { error: pe } = await t.sb.from('profiles').upsert({ id: userId, role, display_name: txt(name, 60) || e.split('@')[0] }, { onConflict: 'id' });
  if (pe) return fail('Convite enviado, mas não consegui gravar o papel.');
  return { ok: true, note };
}

// ---------------------------------------------------------------- Busca e SEO

export async function salvarSinonimo(k: string, from: string, to: string): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  const f = txt(from, 40).toLowerCase(), d = txt(to, 40).toLowerCase();
  if (!f || !d) return fail('Preencha os dois lados.');
  if (f === d) return fail('Os dois lados são iguais.');
  const { error } = await t.sb.from('synonyms').upsert({ from_term: f, to_term: d }, { onConflict: 'from_term' });
  if (error) return fail('Não foi possível salvar.');
  refreshSite();
  return { ok: true };
}

export async function apagarSinonimo(k: string, from: string): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  const { error } = await t.sb.from('synonyms').delete().eq('from_term', String(from));
  if (error) return fail('Não foi possível apagar.');
  refreshSite();
  return { ok: true };
}

/** Só apaga autor que não assina nenhum conteúdo (os créditos publicados não podem sumir). */
export async function apagarAutor(k: string, id: string): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  if (!isUuid(id)) return fail('Autor inválido.');
  const { count } = await t.sb.from('content_authors').select('content_id', { count: 'exact', head: true }).eq('author_id', id);
  if (count) return fail('Esse autor assina conteúdos; troque a autoria no Studio antes de apagar.');
  const { error } = await t.sb.from('authors').delete().eq('id', id);
  if (error) return fail('Não foi possível apagar o autor.');
  return { ok: true };
}

// ---------------------------------------------------------------- Reações padrão do guide

/** Reações que as páginas novas do guide já trazem (cada página ainda pode trocar no Studio). */
export async function salvarReacoes(k: string, labels: string[]): Promise<Result> {
  const t = await need(k, 'editor');
  if ('error' in t) return t;
  const list = cleanReactions(labels);
  if (!list) return fail('Escolha de 2 a 4 reações diferentes.');
  const err = await patchSettings(t.sb, { guideReactions: list });
  return err ? fail('Não foi possível salvar: ' + err) : { ok: true };
}
