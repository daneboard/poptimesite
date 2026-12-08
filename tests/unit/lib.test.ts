import { describe, expect, it } from 'vitest';
import { BASE, INK, PRESETS, mix, stageColors, toneFromColor } from '@/lib/color';
import { pollView, ratingAverage } from '@/lib/poll';
import { expandQuery, matches, norm, slugify } from '@/lib/search';
import { assembleFeed, pollKeysOf } from '@/lib/content/feed';
import { SEED_ITEMS } from '@/lib/content/seed';
import type { AdCreative, ContentCard } from '@/lib/content/types';

describe('color', () => {
  it('mix igual ao protótipo', () => {
    expect(mix('#FFFFFF', BASE, 1)).toBe('#ffffff');
    expect(mix('#FFFFFF', BASE, 0)).toBe('#0b0b0b');
    expect(mix('#B9A6FF', BASE, 0.3)).toBe('#3f3a54');
  });
  it('texto vem do contraste, como nos presets', () => {
    for (const t of Object.values(PRESETS)) expect(toneFromColor(t.bg).fg).toBe(t.fg);
    expect(toneFromColor('#FFFFFF').fg).toBe(INK);
    expect(toneFromColor('#000000').fg).toBe('#FFFFFF');
  });
  it('fundo do palco usa a tinta configurada', () => {
    expect(stageColors(PRESETS.lilac, 30).bgBase).toBe(mix('#B9A6FF', BASE, 0.3));
    expect(stageColors(PRESETS.lilac, 30).fadeC).toMatch(/,0\)$/);
  });
});

describe('poll', () => {
  it('porcentagens e marca do voto', () => {
    const v = pollView(['A', 'B', 'C'], [1, 1, 2], 2);
    expect(v.options.map((o) => o.pct)).toEqual([25, 25, 50]);
    expect(v.options[2].mark).toBe('  ✓');
    expect(v.totalLabel).toBe('4 votos');
    expect(pollView(['A'], [1], null).totalLabel).toBe('1 voto');
    expect(pollView(['A', 'B'], undefined, undefined).voted).toBe(false);
  });
  it('milhar em pt-BR', () => {
    expect(pollView(['A'], [12345], 0).totalLabel).toBe('12.345 votos');
  });
  it('média do álbum', () => {
    expect(ratingAverage([0, 0, 0, 1, 1])).toEqual({ avg: 4.5, total: 2 });
    expect(ratingAverage([0, 0, 0, 0, 0])).toEqual({ avg: 0, total: 0 });
  });
});

describe('search', () => {
  it('ignora acento e caixa', () => {
    expect(norm('Canção')).toBe('cancao');
    expect(matches('Anitta lança CANÇÃO', ['cancao'])).toBe(true);
    expect(matches('qualquer', [])).toBe(true);
  });
  it('sinônimos nos dois sentidos', () => {
    const syn = [{ from: 'bbb', to: 'big brother' }];
    expect(expandQuery('BBB', syn)).toEqual(['bbb', 'big brother']);
    expect(expandQuery('big brother', syn)).toContain('bbb');
    expect(expandQuery('   ', syn)).toEqual([]);
  });
  it('slug', () => {
    expect(slugify('  O Pop perdeu suas grandes divas? ')).toBe('o-pop-perdeu-suas-grandes-divas');
  });
});

describe('feed', () => {
  const contents = SEED_ITEMS.filter((i) => i.format !== 'ad') as ContentCard[];
  const ad: AdCreative = { id: 'x', kind: 'house', label: 'Anúncio' };
  const fmt = (start: number, every: number) =>
    assembleFeed(contents, { colorMode: 'auto', adEvery: every, adStartAfter: start, feedAds: [ad] }).map((i) => i.format);

  it('seed reproduz a ordem do protótipo (1 anúncio depois de 4 cards)', () => {
    expect(fmt(4, 6)).toEqual(['guide', 'enquete', 'materia', 'flash', 'ad', 'versus', 'quiz', 'ranking', 'album', 'paredao', 'radar']);
    expect(fmt(4, 6).indexOf('ad')).toBe(4);
  });
  it('cadência: começa depois de N e repete a cada M; nunca é o último', () => {
    const f = fmt(2, 3);
    const adIdx = f.flatMap((x, i) => (x === 'ad' ? [i] : []));
    expect(adIdx[0]).toBe(2);
    expect(adIdx[1] - adIdx[0]).toBe(4);
    expect(f[f.length - 1]).not.toBe('ad');
  });
  it('sem campanhas, sem anúncio', () => {
    expect(assembleFeed(contents, { colorMode: 'auto', adEvery: 2, feedAds: [] }).some((i) => i.format === 'ad')).toBe(false);
  });
  it('modo neutro pinta tudo de grafite', () => {
    const out = assembleFeed(contents, { colorMode: 'neutro', adEvery: 6, feedAds: [] });
    for (const i of out) if (i.format !== 'ad') expect(i.tone).toEqual(PRESETS.graphite);
  });
  it('chaves de votação únicas', () => {
    const keys = contents.flatMap(pollKeysOf);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('guide:gPoll');
  });
});
