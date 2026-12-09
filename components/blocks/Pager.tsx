'use client';
import type { CSSProperties, ReactNode } from 'react';
import { clickPager, keyPager } from '@/lib/client/clickPager';

const byItem = (el: HTMLElement) => (el.firstElementChild as HTMLElement | null)?.offsetWidth || el.clientWidth;

/** Trilho horizontal com "clique passa de página" no computador (ver clickPager). */
export function Pager({ style, label = 'Itens (use ← e → para trocar)', children }: { style?: CSSProperties; label?: string; children: ReactNode }) {
  return <div className="sb pager" tabIndex={0} aria-label={label} onClick={clickPager(byItem)} onKeyDown={keyPager(byItem)} style={style}>{children}</div>;
}
