import type { GuideCard, GuidePage } from '@/lib/content/types';
import { AuthorPill, MediaBox } from '@/components/base/Media';
import { GuideShell, GuideVersus } from './GuideShell';
import { PollOptions } from './PollOptions';
import { Reactions } from './Reactions';
import { AdSlot } from './AdSlot';
import { ShareButton } from './Islands';
import { TrueFalse } from './TrueFalse';
import { EmbedFrame } from './EmbedFrame';
import { RichText } from '@/components/base/RichText';

const col = (gap: number) => ({ display: 'flex', flexDirection: 'column', gap }) as const;

function Page({ p, it, first, priority }: { p: GuidePage; it: GuideCard; first: boolean; priority?: boolean }) {
  switch (p.type) {
    case 'cover':
      return (
        <section className="page">
          <div style={{ position: 'relative', flex: 1, minHeight: 200, display: 'flex' }}>
            <MediaBox media={p.media} className="round fade" style={{ flex: 1 }} priority={priority && first} />
            <AuthorPill authors={it.authors} />
          </div>
          <div style={{ padding: '0 6px', ...col(8) }}>
            <h2 className="H" style={{ fontSize: 44 }}>{it.title}</h2>
            {it.dek && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, opacity: 0.85 }}>{it.dek}</p>}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
              <span style={{ opacity: 0.75 }}>{p.chaptersLabel}</span><span>arraste <span className="nudge">→</span></span>
            </div>
          </div>
        </section>
      );
    case 'text':
      return (
        <section className="page">
          <MediaBox media={p.media} className="round fade" style={{ height: 220 }} />
          <div className="sb" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 6px', ...col(10) }}>
            <span className="kick" style={{ opacity: 0.7 }}>{p.label}</span>
            <h3 className="H" style={{ fontSize: 34 }}>{p.title}</h3>
            <RichText rich={p.rich} text={p.text} style={{ margin: 0, fontSize: 14, lineHeight: 1.55, opacity: 0.85 }} />
            {p.reactions && <Reactions r={p.reactions} />}
          </div>
        </section>
      );
    case 'data':
      if (p.bars.some((b) => typeof b.label === 'string')) return <DataBars p={p} />;
      return (
        <section className="page">
          <MediaBox media={p.media} className="round fade" style={{ height: 190 }} />
          <div style={{ padding: '0 6px', flex: 1, ...col(10) }}>
            <span className="kick" style={{ opacity: 0.7 }}>{p.label}</span>
            <h3 className="H" style={{ fontSize: 32 }}>{p.title}</h3>
            <div style={{ flex: 1, minHeight: 80, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
              {p.bars.map((b, i) => <div key={i} style={{ flex: 1, height: b.h + '%', background: 'currentColor', opacity: b.op, borderRadius: '8px 8px 0 0' }} />)}
            </div>
            <span style={{ fontSize: 11, opacity: 0.7 }}>{p.source}</span>
          </div>
        </section>
      );
    case 'ad':
      return (
        <section className="page" style={{ gap: 8 }}>
          <span className="kick" style={{ opacity: 0.7, paddingLeft: 6 }}>Publicidade</span>
          <AdSlot creative={p.creative || { id: 'house-guide', kind: 'house', label: 'Anúncio entre capítulos' }} placement="guide_chapter" style={{ flex: 1 }} />
        </section>
      );
    case 'poll':
      return (
        <section className="page" style={{ gap: 10 }}>
          <MediaBox media={p.media} className="round fade" style={{ height: 180 }} />
          <div style={{ padding: '0 6px', ...col(8) }}>
            <span className="kick" style={{ opacity: 0.7 }}>{p.label}</span>
            <h3 className="H" style={{ fontSize: 30 }}>{p.title}</h3>
            <PollOptions poll={p.poll} />
          </div>
        </section>
      );
    case 'truefalse':
      return (
        <section className="page" style={{ gap: 10 }}>
          <MediaBox media={p.media} className="round fade" style={{ flex: 1, minHeight: 140 }} />
          <div className="sb" style={{ padding: '0 6px', overflowY: 'auto', minHeight: 0, flex: 'none', maxHeight: '62%', ...col(10) }}>
            <span className="kick" style={{ opacity: 0.7 }}>{p.label || 'Verdadeiro ou falso?'}</span>
            <h3 className="H" style={{ fontSize: 30 }}>{p.title}</h3>
            <TrueFalse poll={p.poll} answer={p.answer} explain={p.explain} />
          </div>
        </section>
      );
    case 'embed':
      return (
        <section className="page" style={{ gap: 10 }}>
          {(p.label || p.title) && (
            <div style={{ padding: '0 6px', ...col(6) }}>
              {p.label && <span className="kick" style={{ opacity: 0.7 }}>{p.label}</span>}
              {p.title && <h3 className="H" style={{ fontSize: 28 }}>{p.title}</h3>}
            </div>
          )}
          <div className="sb" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
            <EmbedFrame embed={p.embed} preview={it.id.startsWith('previa-')} />
          </div>
        </section>
      );
    case 'versus':
      return (
        <section className="page" style={{ gap: 10 }}>
          <GuideVersus a={p.a} b={p.b} poll={p.poll} />
          <div style={{ padding: '0 6px' }}><span className="kick" style={{ opacity: 0.7 }}>{p.label}</span><h3 className="H" style={{ fontSize: 28, marginTop: 4 }}>{p.title}</h3></div>
        </section>
      );
    case 'opinion':
      return (
        <section className="page">
          <MediaBox media={p.media} className="round fade" style={{ flex: 1, minHeight: 150 }} />
          <div style={{ padding: '0 6px', ...col(10) }}>
            <span className="kick" style={{ opacity: 0.7 }}>{p.label}</span>
            <h3 className="H6" style={{ fontSize: 40 }}>{p.quote}</h3>
            {p.reactions && <Reactions r={p.reactions} />}
          </div>
        </section>
      );
    case 'community':
      return (
        <section className="page" style={{ padding: '0 18px 16px', gap: 10 }}>
          <span className="kick" style={{ opacity: 0.7 }}>{p.label}</span>
          <h3 className="H" style={{ fontSize: 38 }}>{p.title}</h3>
          {p.poll && <PollOptions poll={p.poll} />}
          {p.highlight && (
            <div style={{ borderRadius: 16, padding: '12px 14px', background: 'var(--soft)' }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{p.highlight.handle}</div>
              <div style={{ fontSize: 14, lineHeight: 1.45, marginTop: 4, opacity: 0.85 }}>{p.highlight.text}</div>
            </div>
          )}
          <div style={{ flex: 1 }} />
          <ShareButton path={'/' + it.slug} label="Compartilhar guide" className="btn" style={{ background: 'var(--fg)', color: 'var(--tone)' }} />
        </section>
      );
  }
}

export function GuideCardView({ it, priority }: { it: GuideCard; priority?: boolean }) {
  return (
    <GuideShell id={it.id} tones={it.pages.map((p) => p.tone)}>
      {it.pages.map((p, i) => <Page key={i} p={p} it={it} first={i === 0} priority={priority} />)}
    </GuideShell>
  );
}

const pct = (h: number) => `${String(Math.round(h * 10) / 10).replace('.', ',')}%`;

/** Capítulo de dados com barras nomeadas: lista horizontal (nome + valor + barra), cabe texto longo. */
function DataBars({ p }: { p: Extract<GuidePage, { type: 'data' }> }) {
  const bars = p.bars.filter((b) => b.label?.trim() || b.h > 0).slice(0, 8);
  const max = Math.max(1, ...bars.map((b) => b.h));
  const hasMedia = !!(p.media?.src || p.media?.video || p.media?.youtube);
  return (
    <section className="page">
      {hasMedia && <MediaBox media={p.media} className="round fade" style={{ height: bars.length > 4 ? 110 : 150, flex: 'none' }} />}
      <div className="sb" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 6px', ...col(10) }}>
        <span className="kick" style={{ opacity: 0.7 }}>{p.label}</span>
        <h3 className="H" style={{ fontSize: p.title.length > 44 ? 24 : p.title.length > 28 ? 28 : 32 }}>{p.title}</h3>
        <ul className="gbars">
          {bars.map((b, i) => (
            <li key={i} className="gbar">
              <div className="gbar-t"><span>{b.label}</span><b>{b.value?.trim() || pct(b.h)}</b></div>
              <div className="gbar-track" role="img" aria-label={`${b.label}: ${b.value?.trim() || pct(b.h)}`}>
                <i style={{ width: Math.max(0, Math.min(100, b.h)) + '%', opacity: 0.45 + 0.55 * (b.h / max) }} />
              </div>
            </li>
          ))}
        </ul>
        {p.source && <span style={{ fontSize: 11, lineHeight: 1.35, opacity: 0.7 }}>{p.source}</span>}
      </div>
    </section>
  );
}
