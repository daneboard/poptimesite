import { describe, it, expect, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { microMany } from '@/lib/server/microcache';

describe('microMany (cache curto das contagens de votos)', () => {
  it('busca só o que falta e reaproveita pedidos em andamento', async () => {
    const calls: string[][] = [];
    const load = async (m: string[]) => { calls.push(m); await new Promise((r) => setTimeout(r, 20)); return Object.fromEntries(m.map((k) => [k, [k.length]])); };
    const [a, b] = await Promise.all([microMany('t:', ['x', 'yy'], 1000, load), microMany('t:', ['yy', 'zzz'], 1000, load)]);
    expect(a).toEqual({ x: [1], yy: [2] });
    expect(b).toEqual({ yy: [2], zzz: [3] });
    expect(calls).toEqual([['x', 'yy'], ['zzz']]);
    expect(await microMany('t:', ['x', 'zzz'], 1000, load)).toEqual({ x: [1], zzz: [3] });
    expect(calls.length).toBe(2);
    await new Promise((r) => setTimeout(r, 30));
    await microMany('t:', ['x'], 10, load);
    expect(calls.length).toBe(3);
  });
  it('erro não fica guardado', async () => {
    let n = 0;
    const load = async (m: string[]) => { n++; if (n === 1) throw new Error('x'); return Object.fromEntries(m.map((k) => [k, 1])); };
    await expect(microMany('e:', ['a'], 1000, load)).rejects.toThrow();
    expect(await microMany('e:', ['a'], 1000, load)).toEqual({ a: 1 });
  });
});
