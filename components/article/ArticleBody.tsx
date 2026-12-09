import type { AdCreative, MateriaCard } from '@/lib/content/types';
import { AuthorPill, MediaBox } from '@/components/base/Media';
import { PollOptions } from '@/components/blocks/PollOptions';
import { AdSlot } from '@/components/blocks/AdSlot';
import { EmbedFrame } from '@/components/blocks/EmbedFrame';

/** Corpo da matéria completa (servidor). Medidas = bloco "MATÉRIA COMPLETA" do protótipo. */
export function ArticleBody({ it, ads }: { it: MateriaCard; ads: { mid?: AdCreative; end?: AdCreative } }) {
  const preview = it.id.startsWith('previa-');
  return (
    <>
      <div style={{ position: 'relative' }}>
        <MediaBox media={it.hero} className="fade heroIn" style={{ height: 380 }} badgeStyle={{ top: 64 }} priority sizes="(min-width: 1150px) 480px, 100vw" sound />
        <AuthorPill authors={it.authors} style={{ top: 64 }} />
      </div>
      <div style={{ padding: '0 20px 40px', marginTop: -70, position: 'relative', zIndex: 4, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span className="kick" style={{ opacity: 0.75 }}>{it.kicker} · {it.readMin} min</span>
        <h1 className="H rise" style={{ fontSize: 50 }}>{it.title}</h1>
        {it.body.map((b, i) => {
          switch (b.type) {
            case 'p': return <p key={i} className="p">{b.text}</p>;
            case 'media':
              // YouTube no corpo: 16:9 com a miniatura; o player entra no toque
              if (b.media.youtube) {
                return (
                  <figure key={i} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <MediaBox media={b.media} className="round" credit={false} style={{ width: '100%', aspectRatio: '16 / 9' }} />
                    {b.media.credit && <figcaption style={{ fontSize: 11, fontWeight: 600, opacity: 0.7, textAlign: 'right' }}>{b.media.credit}</figcaption>}
                  </figure>
                );
              }
              // vídeo no corpo: tamanho real (sem corte), com play/pausa, som e barra para avançar
              if (b.media.video) {
                return (
                  <figure key={i} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <video
                      src={b.media.video} poster={b.media.poster} controls playsInline preload="metadata"
                      controlsList="nodownload nofullscreen noremoteplayback noplaybackrate" disablePictureInPicture
                      aria-label={b.media.alt || 'Vídeo'}
                      style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: b.media.w && b.media.h ? `${b.media.w} / ${b.media.h}` : '16 / 9', borderRadius: 20, background: '#000', objectFit: 'contain' }}
                    />
                    {b.media.credit && <figcaption style={{ fontSize: 11, fontWeight: 600, opacity: 0.7, textAlign: 'right' }}>{b.media.credit}</figcaption>}
                  </figure>
                );
              }
              return <MediaBox key={i} media={b.media} className="round fade" style={{ height: b.height || 210 }} />;
            case 'embed': return <EmbedFrame key={i} embed={b.embed} preview={preview} />;
            case 'quote': return <blockquote key={i} className="H6 glass" style={{ position: 'relative', margin: 0, fontSize: 34, padding: 20, borderRadius: 20, background: 'rgba(255,255,255,.1)' }}>{b.text}</blockquote>;
            case 'termometro':
              return (
                <div key={i} style={{ display: 'contents' }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Termômetro POP</div>
                  <PollOptions poll={b.poll} variant="termo" />
                </div>
              );
            case 'ad': {
              const c = b.creative || (b.slot === 'article_mid' ? ads.mid : ads.end);
              if (!c) return null;
              return (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span className="kick" style={{ opacity: 0.6 }}>Publicidade</span>
                  <AdSlot creative={c} placement={b.slot} style={{ height: b.slot === 'article_mid' ? 130 : 90 }} />
                </div>
              );
            }
          }
        })}
      </div>
    </>
  );
}
