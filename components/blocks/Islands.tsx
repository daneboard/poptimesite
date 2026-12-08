'use client';
import { useEffect, useState } from 'react';
import { useFeed } from '@/components/app/context';
import { useRating } from '@/lib/client/hooks';
import { ratingAverage } from '@/lib/poll';
import { track } from '@/lib/client/analytics';

/** "Ler matéria completa": abre a matéria por cima do feed (o href serve sem JS e para o Google). */
export function ReadMore({ id, href }: { id: string; href: string }) {
  const { openArticle } = useFeed();
  return (
    <a
      href={href}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openArticle(id); }}
      className="btn"
      style={{ background: 'var(--fg)', color: 'var(--tone)' }}
    >Ler matéria completa</a>
  );
}

function rel(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return 'há ' + Math.floor(s / 60) + ' min';
  if (s < 86400) return 'há ' + Math.floor(s / 3600) + ' h';
  const d = Math.floor(s / 86400);
  return d === 1 ? 'ontem' : 'há ' + d + ' dias';
}

/** Tempo relativo ("há 2 h"). O HTML vem do cache; o cliente corrige ao montar. */
export function RelTime({ iso }: { iso: string }) {
  const [t, setT] = useState(() => rel(iso));
  useEffect(() => {
    setT(rel(iso));
    const i = setInterval(() => setT(rel(iso)), 60_000);
    return () => clearInterval(i);
  }, [iso]);
  return <time dateTime={iso} suppressHydrationWarning>{t}</time>;
}

const STAR = 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z';

/** Nota de 1 a 5 do álbum + média da comunidade depois de votar. */
export function AlbumStars({ ratingKey, base }: { ratingKey: string; base: number[] }) {
  const { stars, counts, rate } = useRating(ratingKey, base);
  const { avg, total } = ratingAverage(counts);
  return (
    <>
      <div role="radiogroup" aria-label="Sua nota de 1 a 5" style={{ display: 'flex', gap: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n} type="button" role="radio" aria-checked={stars === n} aria-label={n + (n === 1 ? ' estrela' : ' estrelas')}
            onClick={() => { rate(n); track('rating', { stars: n }); }}
            style={{ flex: 1, height: 44, border: 0, borderRadius: 12, background: n <= stars ? 'var(--fg)' : 'var(--soft)', color: n <= stars ? 'var(--tone)' : 'var(--fg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill={n <= stars ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d={STAR} /></svg>
          </button>
        ))}
      </div>
      <span style={{ fontSize: 12, opacity: 0.75 }}>
        {stars
          ? 'Comunidade: ' + avg.toFixed(1).replace('.', ',') + '/5 · ' + total.toLocaleString('pt-BR') + (total === 1 ? ' nota' : ' notas')
          : 'Dê sua nota para ver a média da comunidade.'}
      </span>
    </>
  );
}

/** Botão de compartilhar com a aparência pedida. */
export function ShareButton({ path, label, className, style, text }: { path: string; label: string; className?: string; style?: React.CSSProperties; text?: string }) {
  const { share } = useFeed();
  return <button type="button" onClick={() => share(path, text)} className={className} style={style}>{label}</button>;
}
