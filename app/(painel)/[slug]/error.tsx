'use client';

/**
 * Rede de segurança do painel: se algo escapar e quebrar a tela, aparece isto (e não a página
 * genérica do navegador). O Studio grava a cópia do que estava sendo editado neste navegador ao
 * sair da tela, então recarregar mostra o aviso “Recuperar”.
 */
export default function PainelError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 24, boxSizing: 'border-box', background: '#F4F3F1' }}>
      <div className="panel" style={{ maxWidth: 460, background: '#fff', padding: 28, gap: 12, borderRadius: 20 }}>
        <h1 className="d" style={{ margin: 0, fontSize: 30, lineHeight: 1 }}>A tela travou</h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
          Na maioria das vezes é porque o painel foi atualizado com esta aba aberta. Recarregue para continuar.
        </p>
        <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
          Se você estava no Studio, nada se perdeu: o que foi editado ficou guardado neste navegador.
          Ao abrir o conteúdo de novo, clique em <b>Recuperar</b>.
        </p>
        <div className="hrow" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
          <button type="button" className="btn soft" onClick={() => reset()}>Tentar de novo</button>
          <button type="button" className="btn ink" onClick={() => window.location.reload()}>Recarregar a página</button>
        </div>
      </div>
    </div>
  );
}
