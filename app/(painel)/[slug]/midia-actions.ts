'use server';
import { cfEnv } from '@/lib/server/cf';
import { teamMember } from '@/lib/painel/guard';
import type { GalleryItem } from '@/lib/studio/media-types';

interface Row {
  id: string; kind: GalleryItem['kind']; variants: Record<string, string>; width: number | null; height: number | null;
  dominant_color: string | null; thumb: string | null; alt: string; credit: string | null; created_at: string; used_in: string[];
}

/** Galeria: busca pelo texto de qualquer post onde a imagem aparece (ou pelo alt/crédito). */
export async function buscarMidia(k: string, q: string): Promise<GalleryItem[]> {
  const t = await teamMember(k);
  if (!t) return [];
  const { data, error } = await t.sb.rpc('search_media', { p_q: String(q || '').slice(0, 80), p_limit: 120, p_kind: null });
  if (error) { console.error('search_media', error.message); return []; }
  return ((data || []) as Row[]).filter((r) => r.variants?.src).map((r) => ({
    id: r.id, kind: r.kind, src: r.variants.src, webp: r.variants.webp, video: r.variants.video, poster: r.variants.poster, audio: r.variants.audio, youtube: r.variants.youtube, orig: r.variants.orig, rect: r.variants.rect, w: r.width, h: r.height, color: r.dominant_color,
    thumb: r.thumb, alt: r.alt, credit: r.credit, createdAt: r.created_at, usedIn: r.used_in || [],
  }));
}

/** Texto alternativo e crédito ficam na mídia (valem em todo post que a reutiliza). */
export async function atualizarMidia(k: string, id: string, alt: string, credit: string): Promise<{ error?: string }> {
  const t = await teamMember(k);
  if (!t) return { error: 'Sessão expirada.' };
  const { error } = await t.sb.from('media')
    .update({ alt: String(alt || '').trim().slice(0, 300), credit: String(credit || '').trim().slice(0, 120) || null })
    .eq('id', id);
  return error ? { error: 'Não foi possível salvar.' } : {};
}

/** Apaga do banco e do R2 uma imagem que não está em nenhum post (só editor/admin). */
export async function apagarMidia(k: string, id: string): Promise<{ error?: string }> {
  const t = await teamMember(k);
  if (!t) return { error: 'Sessão expirada.' };
  if (t.member.role === 'colunista') return { error: 'Só editores apagam imagens.' };
  const uses = await Promise.all([
    t.sb.from('content_media').select('content_id', { count: 'exact', head: true }).eq('media_id', id),
    t.sb.from('contents').select('id', { count: 'exact', head: true }).eq('cover_id', id),
    t.sb.from('authors').select('id', { count: 'exact', head: true }).eq('avatar_id', id),
    t.sb.from('ad_campaigns').select('id', { count: 'exact', head: true }).eq('media_id', id),
  ]);
  if (uses.some((u) => u.error || u.count)) return { error: 'Essa imagem está em uso.' };
  const { data, error } = await t.sb.from('media').delete().eq('id', id).select('variants').maybeSingle();
  if (error || !data) return { error: 'Não foi possível apagar.' };
  const files = String((data.variants as Record<string, string>)?.files || '').split(',').filter(Boolean);
  const bucket = cfEnv().MEDIA as R2Bucket | undefined;
  if (bucket && files.length) await bucket.delete(files).catch(() => {});
  return {};
}
