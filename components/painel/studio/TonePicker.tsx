'use client';
import { useEffect, useRef, useState } from 'react';
import { EXTRA_COLORS, PRESETS, PRESET_NAMES, isHex, toneOf, type ToneKey } from '@/lib/color';

const nameOf = (v: string) => (v in PRESETS ? PRESET_NAMES[v as ToneKey] : v.toUpperCase());

/**
 * Cor de uma tela do Studio. Por padrão a tela pega a cor da foto; o seletor só serve para
 * escolher a cor quando não há foto, ou para fixar uma cor específica por cima da foto.
 * Fechado é só uma bolinha com a cor atual; aberto mostra os presets e mais cores.
 */
export function TonePicker({ value, auto, photo, onAuto, onPick, label = 'Cor da tela', compact }: {
  /** cor escolhida (preset ou #RRGGBB): vale quando não há foto ou quando está fixa */
  value: string;
  /** a tela está seguindo a foto */
  auto: boolean;
  /** cor tirada da foto da tela, se houver foto */
  photo?: string | null;
  onAuto: () => void;
  onPick: (v: string) => void;
  label?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => { window.removeEventListener('pointerdown', close); window.removeEventListener('keydown', close); };
  }, [open]);

  const fromPhoto = auto && !!photo;
  const bg = fromPhoto ? photo! : toneOf(value).bg;
  const state = fromPhoto ? 'Automática · da foto' : photo ? `Fixa · ${nameOf(value)}` : `${nameOf(value)} · sem foto`;
  const pick = (v: string) => { onPick(v); setOpen(false); };
  const sw = (v: string, title: string) => {
    const on = !fromPhoto && value.toUpperCase() === v.toUpperCase();
    return <button key={v} type="button" role="option" aria-selected={on} title={title} aria-label={title} className={`sw${on ? ' on' : ''}`} style={{ background: toneOf(v).bg }} onClick={() => pick(v)} />;
  };

  return (
    <div ref={ref} className={`tpick${compact ? ' compact' : ''}`}>
      <button type="button" className="tpick-btn" aria-expanded={open} aria-haspopup="listbox" title={`${label}: ${state}`} onClick={() => setOpen((o) => !o)}>
        <span className="tpick-dot" style={{ background: bg }}>{fromPhoto && <i aria-hidden="true">✦</i>}</span>
        {!compact && <span className="tpick-txt"><b>{label}</b><small>{state}</small></span>}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>
      </button>
      {open && (
        <div className="tpick-pop pop" role="listbox" aria-label={label}>
          {photo ? (
            <button type="button" className={`tpick-auto${fromPhoto ? ' on' : ''}`} onClick={() => { onAuto(); setOpen(false); }}>
              <span className="tpick-dot" style={{ background: photo }}><i aria-hidden="true">✦</i></span>
              <span><b>Automática</b><small>a cor da foto desta tela</small></span>
            </button>
          ) : <p className="muted tpick-note">Sem foto nesta tela: escolha a cor. Quando entrar uma foto, a cor passa a vir dela.</p>}
          <span className="lbl">Presets</span>
          <div className="tpick-grid">{(Object.keys(PRESETS) as ToneKey[]).map((k) => sw(k, PRESET_NAMES[k]))}</div>
          <span className="lbl">Mais cores</span>
          <div className="tpick-grid">{EXTRA_COLORS.map((c) => sw(c, c))}</div>
          <label className="tpick-custom">
            <input type="color" value={isHex(value) ? value : toneOf(value).bg} onChange={(e) => onPick(e.target.value.toUpperCase())} aria-label="Outra cor" />
            <span>Outra cor…</span>
          </label>
          {photo && <p className="muted tpick-note">Escolher uma cor aqui fixa a cor por cima da foto.</p>}
        </div>
      )}
    </div>
  );
}
