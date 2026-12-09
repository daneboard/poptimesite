import { describe, expect, it } from 'vitest';
import { SLOTS, recommendedSize } from '@/lib/studio/slots';
import { MEDIA_FILE_RE } from '@/lib/studio/media-key';
import { checklist, derive, draftToCard, newDraft, slugify, FORMATS, allPicks } from '@/lib/studio/formats';

const ID = '11111111-2222-4333-8444-555555555555';
const pick = (id: string, credit?: string) => ({ $media: id, kind: 'photo' as const, src: '/m/x.webp', color: '#FF7A45', credit });

describe('Studio', () => {
  it('recomenda o tamanho do upload pela proporção do espaço', () => {
    expect(recommendedSize(SLOTS.cover)).toBe('1080×1350 px');
    expect(recommendedSize(SLOTS.versus)).toBe('480×1200 px');
    expect(recommendedSize(SLOTS.article, null)).toBe('1080 px de largura');
  });

  it('só serve arquivos de mídia com nome no padrão', () => {
    expect(MEDIA_FILE_RE.test(`2026/12/${ID}-1080.webp`)).toBe(true);
    expect(MEDIA_FILE_RE.test(`2026/12/${ID}-1080.png`)).toBe(false);
    expect(MEDIA_FILE_RE.test(`../2026/12/${ID}-1080.webp`)).toBe(false);
  });

  it('cria rascunho de todos os formatos e a prévia vira card do app', () => {
    for (const [f] of FORMATS) {
      const d = newDraft(ID, f);
      const c = draftToCard({ ...d, title: 'X' }, []);
      expect(c.format).toBe(f);
      expect(c.title).toBe('X');
    }
  });

  it('votação do versus/ranking/paredão usa os nomes; guide conta capítulos', () => {
    const v = derive('versus', { a: { name: 'Daniel' }, b: { name: '' }, poll: { key: ID + ':a', labels: ['', ''] } });
    expect((v.poll as { labels: string[] }).labels).toEqual(['Daniel', 'Lado B']);
    const g = derive('guide', newDraft(ID, 'guide').data);
    expect(((g.pages as { chaptersLabel?: string }[])[0]).chaptersLabel).toBe('4 capítulos');
  });

  it('prévia não mistura votos com os reais', () => {
    const d = newDraft(ID, 'enquete');
    const c = draftToCard(d, []) as unknown as { poll: { key: string; counts: number[] } };
    expect(c.poll.key.startsWith('previa:' + ID + ':')).toBe(true);
    expect(c.poll.counts).toEqual([0, 0, 0]);
  });

  it('checklist e cor automática pela foto', () => {
    const d = { ...newDraft(ID, 'materia'), title: 'Título', cats: ['musica' as const], cover: pick(ID) };
    expect(checklist(d).filter((c) => !c.ok).map((c) => c.label)).toEqual(['Crédito da mídia preenchido', 'Ao menos um autor']);
    const auto = draftToCard({ ...d, colorMode: 'auto' }, []);
    expect(auto.tone.bg).toBe('#FF7A45');
    expect(slugify('Ação & Reação: o Pop!')).toBe('acao-reacao-o-pop');
    expect([...allPicks({ a: [pick('a1')], b: { m: pick('b2') } })]).toEqual(['a1', 'b2']);
  });
});
