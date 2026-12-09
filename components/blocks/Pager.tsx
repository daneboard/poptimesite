'use client';
import type { CSSProperties, ReactNode } from 'react';
import { clickPager } from '@/lib/client/clickPager';

const byItem = (el: HTMLElement) => (el.firstElementChild as HTMLElement | null)?.offsetWidth || el.clientWidth;

/** Trilho horizontal com "clique passa de página" no computador (ver clickPager). */
export function Pager({ style, children }: { style?: CSSProperties; children: ReactNode }) {
  return <div className="sb pager" onClick={clickPager(byItem)} style={style}>{children}</div>;
}
