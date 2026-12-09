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
