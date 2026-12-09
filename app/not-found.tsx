import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="pt stage" style={{ backgroundColor: '#1d1b20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="glow" aria-hidden="true" style={{ backgroundColor: '#24212A' }} />
      <div className="card glass pop" style={{ position: 'relative', height: 'auto', width: 'min(362px, calc(100% - 28px))', background: 'rgba(255,255,255,.1)', padding: 22, gap: 14 }}>
        <h1 className="H" style={{ fontSize: 44 }}>Nada por aqui ainda</h1>
        <p style={{ margin: 0, fontSize: 14, opacity: 0.75 }}>Esse link não existe mais ou nunca existiu.</p>
        <Link href="/" className="btn" style={{ background: '#FFFFFF', color: '#121014' }}>Voltar ao início</Link>
      </div>
    </main>
  );
}
