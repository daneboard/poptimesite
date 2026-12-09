import { describe, expect, it } from 'vitest';
import { orderFeed } from '@/lib/content/feed';

const c = (id: string, format = 'materia') => ({ id, format });
const ids = (l: { id: string }[]) => l.map((x) => x.id).join(',');
const off = { pinGuide: false, mixFormats: false };

describe('ordem do feed (site e painel)', () => {
  const items = [c('a'), c('b'), c('c'), c('d'), c('e')];

  it('sem posições fixas segue a data', () => {
    expect(ids(orderFeed(items, new Map(), off))).toBe('a,b,c,d,e');
  });

  it('card fixo fica exatamente na posição e o resto preenche os espaços', () => {
    expect(ids(orderFeed(items, new Map([['d', 1]]), off))).toBe('a,d,b,c,e');
    expect(ids(orderFeed(items, new Map([['a', 4], ['e', 0]]), off))).toBe('e,b,c,d,a');
  });

  it('conteúdo novo entra nos espaços livres sem empurrar os fixos', () => {
    const novo = [c('n'), ...items];
    expect(ids(orderFeed(novo, new Map([['d', 1]]), off))).toBe('n,d,a,b,c,e');
  });

  it('posição além do fim vai para o fim', () => {
    expect(ids(orderFeed([c('a'), c('b')], new Map([['a', 9]]), off))).toBe('b,a');
  });

  it('guide do dia sobe para o topo, salvo se o topo é fixo', () => {
    const l = [c('a'), c('b'), c('g', 'guide')];
    expect(ids(orderFeed(l, new Map(), { pinGuide: true, mixFormats: false }))).toBe('g,a,b');
    expect(ids(orderFeed(l, new Map([['b', 0]]), { pinGuide: true, mixFormats: false }))).toBe('b,a,g');
  });

  it('evita dois formatos iguais seguidos', () => {
    const l = [c('a'), c('b'), c('x', 'enquete'), c('y', 'enquete')];
    expect(ids(orderFeed(l, new Map(), { pinGuide: false, mixFormats: true }))).toBe('a,x,b,y');
  });
});
