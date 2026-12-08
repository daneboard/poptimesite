'use client';
import { createContext, useContext } from 'react';
import type { Tone } from '@/lib/color';

export interface FeedCtxValue {
  visible: Set<string>;
  peekId: string | null;
  openArticle: (id: string) => void;
  share: (path?: string, text?: string) => void;
  toast: (msg: string) => void;
  setGuideTone: (id: string, tone: Tone) => void;
  bumpIdle: () => void;
}

export const FeedCtx = createContext<FeedCtxValue | null>(null);

export function useFeed(): FeedCtxValue {
  const v = useContext(FeedCtx);
  if (!v) throw new Error('useFeed fora do PopApp');
  return v;
}

const UP = (
  <span className="upx">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 15l7-7 7 7" /></svg>
  </span>
);

/** Um "slot" do feed: altura da tela menos o topo; dá o puxão da dica quando ocioso. */
export function Slot({ id, children }: { id: string; children: React.ReactNode }) {
  const { visible, peekId } = useFeed();
  return (
    <div className={'slot' + (peekId === id ? ' peek' : '')} hidden={!visible.has(id)} data-id={id}>
      <div className="hint" aria-hidden="true">{UP}Arraste pra cima para ver mais</div>
      <div className="lift">{children}</div>
    </div>
  );
}
