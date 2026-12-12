import { describe, expect, it } from 'vitest';
import { cleanRich, richToText, safeHref, textToRich } from '@/lib/rich';

describe('texto rico', () => {
  it('mantém só o subconjunto aceito', () => {
    const doc = cleanRich({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Intertítulo' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Oi ', marks: [{ type: 'bold' }, { type: 'bold' }, { type: 'code' }] }, { type: 'text', text: 'link', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] },
        { type: 'codeBlock', content: [{ type: 'text', text: 'x' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'um' }] }] }, { type: 'paragraph' }] },
        { type: 'paragraph', content: [] },
      ],
    });
    expect(doc).toEqual({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Intertítulo' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Oi ', marks: [{ type: 'bold' }] }, { type: 'text', text: 'link' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'um' }] }] }] },
      ],
    });
    expect(cleanRich({ type: 'doc', content: [{ type: 'paragraph' }] })).toBeNull();
    expect(cleanRich('<p>oi</p>')).toBeNull();
  });

  it('links só http(s) ou do próprio site', () => {
    expect(safeHref('https://poptime.com.br/x')).toBe('https://poptime.com.br/x');
    expect(safeHref('/materia')).toBe('/materia');
    expect(safeHref('//evil.com')).toBeNull();
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,x')).toBeNull();
  });

  it('texto puro e conversão do texto antigo', () => {
    const doc = cleanRich({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Abre' }] },
        { type: 'orderedList', attrs: { start: 1 }, content: ['a', 'b'].map((t) => ({ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] })) },
      ],
    });
    expect(richToText(doc)).toBe('Abre\n\n1. a\n2. b');
    expect(textToRich('um\ndois\n\ntrês').content).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: 'um' }, { type: 'hardBreak' }, { type: 'text', text: 'dois' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'três' }] },
    ]);
  });
});
