'use server';
import { revalidateTag } from 'next/cache';
import { teamMember } from '@/lib/painel/guard';
import { saveDraft, type SaveMode, type SaveResult } from '@/lib/studio/store';
import { slugify, type AuthorOpt, type Draft } from '@/lib/studio/formats';

/** Salvar rascunho, publicar agora ou agendar (RLS: colunista só mexe nos próprios rascunhos). */
export async function salvarConteudo(k: string, d: Draft, mode: SaveMode, when?: string | null): Promise<SaveResult> {
  const t = await teamMember(k);
  if (!t) return { error: 'Sua sessão expirou. Entre de novo (o rascunho continua nesta aba).' };
  if (!d || typeof d !== 'object') return { error: 'Conteúdo inválido.' };
  if (JSON.stringify(d).length > 400_000) return { error: 'Conteúdo grande demais.' };
  const r = await saveDraft(t.sb, t.member.id, t.member.role, d, mode, when);
  if (r.ok) {
    revalidateTag('feed', { expire: 0 });
    revalidateTag('content:' + d.id, { expire: 0 });
  }
  return r;
}

/** Novo autor (aparece nas pílulas de autoria). Só editor/admin. */
export async function criarAutor(k: string, name: string): Promise<{ author?: AuthorOpt; error?: string }> {
  const t = await teamMember(k);
  if (!t) return { error: 'Sessão expirada.' };
  if (t.member.role === 'colunista') return { error: 'Só editores criam autores.' };
  const n = String(name || '').trim().slice(0, 60);
  if (!n) return { error: 'Digite o nome.' };
  let slug = slugify(n) || 'autor';
  const { data: taken } = await t.sb.from('authors').select('slug').like('slug', slug + '%');
  const used = new Set((taken || []).map((x) => x.slug as string));
  for (let i = 2; used.has(slug); i++) slug = `${slugify(n)}-${i}`;
  const { data, error } = await t.sb.from('authors').insert({ name: n, slug }).select('id,slug,name').single();
  if (error || !data) return { error: 'Não foi possível criar o autor.' };
  return { author: data as AuthorOpt };
}
