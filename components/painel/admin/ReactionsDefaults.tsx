'use client';
import { useState } from 'react';
import { salvarReacoes } from '@/app/(painel)/[slug]/admin-actions';
import { RX_SUGGEST } from '@/lib/studio/formats';
import { useAct } from './ui';

/** Reações padrão das páginas do guide (texto e opinião). Cada página ainda pode trocar no Studio. */
export function ReactionsDefaults({ k, initial, canEdit }: { k: string; initial: string[]; canEdit: boolean }) {
  const { run, pending } = useAct();
  const [list, setList] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [add, setAdd] = useState('');
  const dirty = JSON.stringify(list) !== saved;
  const put = (x: string) => { const v = x.replace(/\s+/g, ' ').trim().slice(0, 24); if (v && !list.includes(v) && list.length < 4) setList([...list, v]); };
  return (
    <>
      <div className="hrow" style={{ gap: 6 }}>
        {list.map((l, i) => (
          <span key={l} className="tag soft" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, fontSize: 13 }}>
            {canEdit && i > 0 && <button type="button" className="x muted" aria-label={`Mover ${l} para a esquerda`} onClick={() => setList(list.map((x, j) => (j === i - 1 ? l : j === i ? list[i - 1] : x)))}>‹</button>}
            {l}
            {canEdit && list.length > 2 && <button type="button" className="x muted" aria-label={`Tirar ${l}`} onClick={() => setList(list.filter((x) => x !== l))}>×</button>}
          </span>
        ))}
      </div>
      {canEdit && (
        <>
          {list.length < 4 && (
            <form className="hrow" onSubmit={(e) => { e.preventDefault(); put(add); setAdd(''); }}>
              <input className="input" value={add} onChange={(e) => setAdd(e.target.value)} placeholder="Outra reação (texto ou emoji)" aria-label="Nova reação" maxLength={24} style={{ flex: '1 1 160px', height: 38 }} />
              <button type="submit" className="btn soft" disabled={!add.trim()}>+ Adicionar</button>
            </form>
          )}
          {list.length < 4 && (
            <div className="hrow" style={{ gap: 6 }}>
              {RX_SUGGEST.filter((x) => !list.includes(x)).map((x) => (
                <button key={x} type="button" className="btn soft" style={{ height: 30, fontSize: 12 }} onClick={() => put(x)}>+ {x}</button>
              ))}
            </div>
          )}
          <div className="hrow" style={{ justifyContent: 'space-between' }}>
            <small className="muted">De 2 a 4. Vale para as páginas novas; as já criadas trocam no Studio.</small>
            <button type="button" className="btn ink" disabled={pending || !dirty || list.length < 2}
              onClick={async () => { if (await run(() => salvarReacoes(k, list), 'Reações salvas.', false)) setSaved(JSON.stringify(list)); }}>Salvar reações</button>
          </div>
        </>
      )}
    </>
  );
}
