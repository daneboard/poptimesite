import type { AdCreative, MateriaCard } from '@/lib/content/types';
import { AuthorPill, MediaBox } from '@/components/base/Media';
import { PollOptions } from '@/components/blocks/PollOptions';
import { AdSlot } from '@/components/blocks/AdSlot';
import { EmbedFrame } from '@/components/blocks/EmbedFrame';
import { InlineVideo } from '@/components/base/InlineVideo';
import { RichText } from '@/components/base/RichText';
import { Carousel } from '@/components/blocks/Carousel';

const RATIOS: Record<string, string> = { '4:5': '4 / 5', '1:1': '1 / 1', '3:2': '3 / 2', '16:9': '16 / 9' };
const SIZES = { full: '(min-width: 1150px) 440px, 92vw', medium: '(min-width: 1150px) 340px, 72vw', small: '(min-width: 1150px) 250px, 52vw' };

/** Corpo da matéria completa (servidor). Medidas = bloco "MATÉRIA COMPLETA" do protótipo. */
export function ArticleBody({ it, ads }: { it: MateriaCard; ads: { mid?: AdCreative; end?: AdCreative } }) {
  const preview = it.id.startsWith('previa-');
  return (
    <>
      <div style={{ position: 'relative' }}>
        <MediaBox media={it.hero} className="fade heroIn" style={{ width: '100%', aspectRatio: it.hero.w && it.hero.h ? `${it.hero.w} / ${it.hero.h}` : '4 / 5', minHeight: 380, maxHeight: 'calc(var(--apph, 100svh) * .6)' }} badgeStyle={{ top: 64 }} priority sizes="(min-width: 1150px) 480px, 100vw" sound />
        <AuthorPill authors={it.authors} style={{ top: 64 }} />
      </div>
      <div style={{ padding: '0 20px 40px', marginTop: -70, position: 'relative', zIndex: 4, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <span className="kick" style={{ opacity: 0.75 }}>{it.kicker} · {it.readMin} min</span>
        <h1 className="H rise" style={{ fontSize: 50 }}>{it.title}</h1>
        {it.body.map((b, i) => {
          switch (b.type) {
            case 'p': return <RichText key={i} className="p" rich={b.rich} text={b.text} />;
            case 'media': {
              const size = b.size || 'full';
              // YouTube no corpo: 16:9 com a miniatura; o player entra no toque
              if (b.media.youtube) {
                return (
                  <figure key={i} className={`amedia ${size}`}>
                    <MediaBox media={b.media} className="round" credit={false} style={{ width: '100%', aspectRatio: '16 / 9' }} />
                    {b.media.credit && <figcaption>{b.media.credit}</figcaption>}
                  </figure>
                );
              }
              // vídeo no corpo: tamanho real (sem corte), no bloco arredondado, com o player do site
              if (b.media.video) {
                return (
                  <figure key={i} className={`amedia ${size}`}>
                    <InlineVideo src={b.media.video} poster={b.media.poster} label={b.media.alt || ''} ratio={b.media.w && b.media.h ? `${b.media.w} / ${b.media.h}` : '16 / 9'} />
                    {b.media.credit && <figcaption>{b.media.credit}</figcaption>}
                  </figure>
                );
              }
              // foto/GIF/áudio: inteira, na proporção do recorte (o que se recorta é o que aparece)
              const ar = b.media.w && b.media.h ? `${b.media.w} / ${b.media.h}` : null;
              return (
                <figure key={i} className={`amedia ${size}`}>
                  <MediaBox media={b.media} className="round" credit={false} sizes={SIZES[size]} style={ar ? { width: `min(100%, calc(var(--apph, 100svh) * .75 * ${(b.media.w! / b.media.h!).toFixed(4)}))`, aspectRatio: ar, alignSelf: 'center' } : { width: '100%', height: b.height || 210 }} />
                  {b.media.credit && <figcaption>{b.media.credit}</figcaption>}
                </figure>
              );
            }
            case 'gallery': {
              // na prévia do Studio as fotos ainda vazias aparecem como espaço reservado
              const items = preview ? b.items : b.items.filter((x) => x.media?.src);
              if (!items.length) return null;
              return (
                <Carousel key={i} items={items} ratio={RATIOS[b.ratio || '4:5'] || '4 / 5'} sizes={SIZES[b.size || 'full']} size={b.size || 'full'} />
              );
            }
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
