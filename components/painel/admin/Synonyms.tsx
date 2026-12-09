'use client';
import { useState } from 'react';
import { apagarSinonimo, salvarSinonimo } from '@/app/(painel)/[slug]/admin-actions';
import { useAct } from './ui';

/** Sinônimos da busca: o que o leitor digita → o que deve aparecer. */
export function Synonyms({ k, list, canEdit }: { k: string; list: { from: string; to: string }[]; canEdit: boolean }) {
  const { run, pending } = useAct();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  return (
    <>
      {list.map((s) => (
        <div key={s.from} className="hrow" style={{ fontSize: 14 }}>
          <span className="tag soft">{s.from}</span>→<span className="tag brand">{s.to}</span>
          {canEdit && <button type="button" className="x muted" aria-label={`Apagar sinônimo ${s.from}`} disabled={pending} onClick={() => run(() => apagarSinonimo(k, s.from), 'Sinônimo apagado.')}>×</button>}
        </div>
      ))}
      {!list.length && <div className="muted" style={{ fontSize: 13 }}>Nenhum sinônimo ainda.</div>}
      {canEdit && (
        <form className="hrow" onSubmit={async (e) => { e.preventDefault(); if (await run(() => salvarSinonimo(k, from, to), 'Sinônimo salvo.')) { setFrom(''); setTo(''); } }}>
          <input className="input" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="o leitor digita" aria-label="O leitor digita" maxLength={40} style={{ flex: '1 1 120px', height: 38 }} />
          →
          <input className="input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="buscar por" aria-label="Buscar por" maxLength={40} style={{ flex: '1 1 120px', height: 38 }} />
          <button type="submit" className="btn soft" disabled={pending || !from.trim() || !to.trim()}>+ Adicionar</button>
        </form>
      )}
    </>
  );
}
