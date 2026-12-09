/** Moldura das telas de entrada: logo do painel + cartão branco centralizado (peças do admin.dc). */
export function Gate({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <main className="gate">
      <section className="panel rise" aria-labelledby="gate-title">
        <div>
          <div className="d logo" aria-label="POPTime">poptime<span>.</span></div>
          <div className="muted" style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>painel admin</div>
        </div>
        <div>
          <h1 id="gate-title" className="d" style={{ margin: 0, fontSize: 36, lineHeight: 1 }}>{title}</h1>
          {sub ? <p className="muted" style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.45 }}>{sub}</p> : null}
        </div>
        {children}
      </section>
    </main>
  );
}
