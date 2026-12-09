/**
 * Blocos do feed, renderizados no servidor (zero JS para o leitor). As partes
 * interativas são ilhas client pequenas. Markup e medidas = app-mobile.dc.html.
 */
import type {
  AdCard, AlbumCard, EnqueteCard, FeedItem, FlashCard, MateriaCard, RadarCard, RankingCard,
} from '@/lib/content/types';
import { AuthorPill, MediaBox } from '@/components/base/Media';
import { Pager } from './Pager';
import { toneStyle } from './tone';
import { PollOptions } from './PollOptions';
import { AdSlot } from './AdSlot';
import { AlbumStars, ReadMore, RelTime } from './Islands';
import { RankingList } from './RankingList';
import { VersusCardView } from './VersusCard';
import { ParedaoCardView } from './ParedaoCard';
import { QuizCardView } from './QuizCard';
import { GuideCardView } from './GuideCard';

const pad = { padding: '4px 18px 18px', display: 'flex', flexDirection: 'column' } as const;

function Enquete({ it, priority }: { it: EnqueteCard; priority?: boolean }) {
  return (
    <article className="card" style={toneStyle(it.tone)}>
      <MediaBox media={it.media} className="fade" style={{ flex: 1, minHeight: 200 }} priority={priority} sound />
      <div style={{ ...pad, gap: 8 }}>
        <span className="kick" style={{ opacity: 0.7 }}>{it.kicker}</span>
        <h2 className="H" style={{ fontSize: 40 }}>{it.title}</h2>
        <PollOptions poll={it.poll} />
      </div>
    </article>
  );
}

function Materia({ it, priority }: { it: MateriaCard; priority?: boolean }) {
  return (
    <article className="card" style={toneStyle(it.tone)}>
      <MediaBox media={it.media} className="fade" style={{ flex: 1, minHeight: 220 }} priority={priority} sound />
      <AuthorPill authors={it.authors} />
      <div style={{ ...pad, gap: 10 }}>
        <span className="kick" style={{ opacity: 0.7 }}>{it.kicker} · {it.readMin} min</span>
        <h2 className="H" style={{ fontSize: 42 }}>{it.title}</h2>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, opacity: 0.85 }}>{it.dek}</p>
        <ReadMore id={it.id} href={'/' + it.slug} />
      </div>
    </article>
  );
}

function Flash({ it, priority }: { it: FlashCard; priority?: boolean }) {
  return (
    <article className="card" style={toneStyle(it.tone)}>
      <MediaBox media={it.media} className="fade" style={{ flex: 1, minHeight: 220 }} priority={priority} sound />
      <AuthorPill authors={it.authors} />
      <div style={{ ...pad, gap: 10 }}>
        <span className="kick" style={{ opacity: 0.7 }}>{it.kicker} · <RelTime iso={it.publishedAt} /></span>
        <h2 className="H" style={{ fontSize: 38 }}>{it.title}</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, lineHeight: 1.4 }}>
          {it.bullets.map((b, i) => (
            <div key={i} style={{ display: 'flex', gap: 10 }}><span className="dot" />{b}</div>
          ))}
        </div>
      </div>
    </article>
  );
}

function Ranking({ it }: { it: RankingCard }) {
  return (
    <article className="card" style={toneStyle(it.tone, { padding: 18, gap: 10 })}>
      <span className="kick" style={{ opacity: 0.7 }}>{it.kicker}</span>
      <h2 className="H" style={{ fontSize: 38 }}>{it.title}</h2>
      <RankingList items={it.items} poll={it.poll} />
    </article>
  );
}

function Album({ it, priority }: { it: AlbumCard; priority?: boolean }) {
  return (
    <article className="card" style={toneStyle(it.tone)}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
        <MediaBox media={it.media} className="fade" style={{ flex: 1 }} badge="Prévia em áudio" priority={priority} sound />
        <AuthorPill authors={it.authors} />
        <div className="H" style={{ position: 'absolute', right: 14, bottom: 14, width: 64, height: 64, borderRadius: 32, background: it.tone.bg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 4 }}>
          <span style={{ fontSize: 28 }}>{it.scoreLabel}</span>
          <span style={{ fontFamily: "var(--font-mona), 'Mona Sans', sans-serif", fontSize: 9, fontWeight: 800 }}>NOTA</span>
        </div>
      </div>
      <div style={{ ...pad, gap: 8 }}>
        <div><span className="kick" style={{ opacity: 0.7 }}>{it.kicker}</span><h2 className="H" style={{ fontSize: 32, marginTop: 4 }}>{it.title}</h2></div>
        <AlbumStars ratingKey={it.rating.key} base={it.rating.counts} />
      </div>
    </article>
  );
}

const RADAR_BADGE: Record<string, string> = { audio: 'Áudio', video: 'Trailer', gif: 'GIF', photo: 'Foto', archive: 'Foto de arquivo', file: '' };

function Radar({ it }: { it: RadarCard }) {
  return (
    <article className="card" style={toneStyle(it.tone, { padding: '18px 0 16px', gap: 12 })}>
      <div style={{ padding: '0 18px' }}><span className="kick" style={{ opacity: 0.7 }}>{it.kicker}</span><h2 className="H" style={{ fontSize: 38, marginTop: 4 }}>{it.title}</h2></div>
      <Pager style={{ flex: 1, minHeight: 0, display: 'flex', gap: 10, overflowX: 'auto', padding: '0 18px', scrollSnapType: 'x mandatory', scrollBehavior: 'smooth' }}>
        {it.items.map((x, i) => (
          <div key={i} style={{ flex: '0 0 78%', scrollSnapAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <MediaBox media={x.media} className="round" style={{ flex: 1 }} badge={RADAR_BADGE[x.media.kind] || true} sizes="(min-width: 1150px) 350px, 78vw" />
            <div><div className="kick" style={{ opacity: 0.7 }}>{x.label}</div><div className="H" style={{ fontSize: 26 }}>{x.title}</div></div>
          </div>
        ))}
      </Pager>
    </article>
  );
}

function FeedAd({ it }: { it: AdCard }) {
  return (
    <article className="card" style={{ background: 'rgba(255,255,255,.08)', padding: 12, gap: 8 }}>
      <span className="kick" style={{ opacity: 0.6, paddingLeft: 4 }}>Publicidade</span>
      <AdSlot creative={it.creative} placement="feed" style={{ flex: 1 }} />
    </article>
  );
}

export function Block({ it, priority }: { it: FeedItem; priority?: boolean }) {
  switch (it.format) {
    case 'guide': return <GuideCardView it={it} priority={priority} />;
    case 'enquete': return <Enquete it={it} priority={priority} />;
    case 'materia': return <Materia it={it} priority={priority} />;
    case 'flash': return <Flash it={it} priority={priority} />;
    case 'ad': return <FeedAd it={it} />;
    case 'versus': return <VersusCardView it={it} />;
    case 'quiz': return <QuizCardView it={it} />;
    case 'ranking': return <Ranking it={it} />;
    case 'album': return <Album it={it} priority={priority} />;
    case 'paredao': return <ParedaoCardView it={it} />;
    case 'radar': return <Radar it={it} />;
  }
}
