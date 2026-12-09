'use client';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { mix, BASE, type Tone } from '@/lib/color';
import { track } from '@/lib/client/analytics';

/**
 * Matéria completa: abre com clip-path a partir do card (0,5s) e fecha no caminho
 * inverso (0,32s). Barra de 3px + pílula "42% lido" com anel.
 */
export function ArticleOverlay({ tone, closing, onClose, onShare, children }: {
  tone: Tone; closing: boolean; onClose: () => void; onShare: () => void; children: ReactNode;
}) {
  const [pct, setPct] = useState(0);
  const marks = useRef(new Set<number>());
  const raf = useRef(0);
  const opBg = mix(tone.bg, BASE, 0.45);

  const onScroll = (e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const max = Math.max(1, el.scrollHeight - el.clientHeight);
      const p = Math.max(0, Math.min(100, Math.round((el.scrollTop * 100) / max)));
      setPct(p);
      for (const m of [25, 50, 75, 100]) if (p >= m && !marks.current.has(m)) { marks.current.add(m); track('read_progress', { pct: m }); }
    });
  };

  const glassBtn: CSSProperties = { position: 'relative', width: 40, height: 40, border: 0, borderRadius: 20, background: 'rgba(11,11,11,.35)', WebkitBackdropFilter: 'blur(10px)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center' };

  return (
    <section aria-label="Matéria" className={closing ? 'closeA' : 'openA'} style={{ ['--tone' as string]: opBg, position: 'absolute', inset: 0, zIndex: 30, background: opBg, color: '#FFFFFF', display: 'flex', flexDirection: 'column' } as CSSProperties}>
      <article className="sb" onScroll={onScroll} style={{ flex: 1, minHeight: 0, overflowX: 'hidden', overflowY: 'auto', overscrollBehaviorX: 'none', touchAction: 'pan-y', position: 'relative' }}>
        {children}
      </article>
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 3, zIndex: 9, background: 'rgba(255,255,255,.15)' }}>
        <div style={{ height: '100%', width: pct + '%', background: '#FFFFFF', transition: 'width .15s linear' }} />
      </div>
      <div role="status" aria-label={pct + '% da matéria lido'} className="glass" style={{ position: 'absolute', left: '50%', bottom: 18, transform: 'translateX(-50%)', zIndex: 9, height: 34, padding: '0 14px', borderRadius: 17, display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(11,11,11,.45)', WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
        <svg width="18" height="18" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="5" />
          <circle cx="18" cy="18" r="15" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeDasharray={(pct * 0.9425).toFixed(1) + ' 94.25'} transform="rotate(-90 18 18)" />
        </svg>
        {pct >= 100 ? 'Leitura concluída' : pct + '% lido'}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56, padding: '0 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'linear-gradient(to bottom, rgba(0,0,0,.6), rgba(0,0,0,0))', zIndex: 8 }}>
        <button type="button" onClick={onClose} aria-label="Voltar" className="glass" style={glassBtn}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <img src="/logo-poptime-branco.png" alt="poptime" width={73} height={20} style={{ height: 20, width: 'auto' }} />
        <button type="button" onClick={onShare} aria-label="Compartilhar" className="glass" style={glassBtn}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5" /><path d="M5 13v7h14v-7" /></svg>
        </button>
      </div>
    </section>
  );
}
