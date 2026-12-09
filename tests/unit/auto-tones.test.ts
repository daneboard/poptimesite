import { describe, expect, it } from 'vitest';
import { PRESETS, autoPageTones, toneFromColor } from '@/lib/color';

describe('autoPageTones (guide com cor automática pela foto)', () => {
  const card = toneFromColor('#EFAD8D');
  it('página com foto própria ganha a cor da foto', () => {
    const out = autoPageTones([{ type: 'text', tone: PRESETS.lemon, media: { color: '#1E3A8A' } }], card);
    expect(out[0].tone).toEqual(toneFromColor('#1E3A8A'));
  });
  it('capa sem cor própria usa a cor do card; demais mantêm o preset', () => {
    const out = autoPageTones([{ type: 'cover', tone: PRESETS.lilac, media: { kind: 'photo' } }, { type: 'poll', tone: PRESETS.coral }], card);
    expect(out[0].tone).toEqual(card);
    expect(out[1].tone).toEqual(PRESETS.coral);
  });
});

describe('cor por tela (preset, cor livre, cor fixa)', () => {
  it('toneOf aceita preset e cor livre; texto pelo contraste', async () => {
    const { toneOf, PRESETS: P } = await import('@/lib/color');
    expect(toneOf('lilac')).toEqual(P.lilac);
    expect(toneOf('#0A1F44').fg).toBe('#FFFFFF');
    expect(toneOf('#FFF3B0').fg).toBe('#121014');
    expect(toneOf('xx')).toEqual(P.graphite);
  });
  it('página com foto e cor fixa (toneAuto false) mantém a cor escolhida', () => {
    const out = autoPageTones([{ type: 'text', tone: '#7B2CBF', toneAuto: false, media: { color: '#1E3A8A' } }], PRESETS.wine);
    expect(out[0].tone).toEqual(toneFromColor('#7B2CBF'));
  });
  it('página sem foto usa a cor escolhida (cor livre)', () => {
    const out = autoPageTones([{ type: 'poll', tone: '#FF9F1C', media: { kind: 'photo' } }], PRESETS.wine);
    expect(out[0].tone).toEqual(toneFromColor('#FF9F1C'));
  });
  it('card com cor fixa: capa segue o card; páginas antigas não seguem a foto', () => {
    const card = toneFromColor('#14B8A6');
    const out = autoPageTones([{ type: 'cover', tone: PRESETS.lilac, media: { color: '#000000' } }, { type: 'text', tone: PRESETS.lemon, media: { color: '#1E3A8A' } }], card, false);
    expect(out[0].tone).toEqual(card);
    expect(out[1].tone).toEqual(PRESETS.lemon);
  });
});

describe('reações do guide', () => {
  it('cleanReactions: 2 a 4, sem repetir, aparadas', async () => {
    const { cleanReactions } = await import('@/lib/studio/formats');
    expect(cleanReactions([' Amei ', 'Hino', 'Amei'])).toEqual(['Amei', 'Hino']);
    expect(cleanReactions(['só uma'])).toBeNull();
    expect(cleanReactions(['a', 'b', 'c', 'd', 'e'])).toBeNull();
    expect(cleanReactions('x')).toBeNull();
  });
});
