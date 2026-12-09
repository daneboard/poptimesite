import { PopApp, type SlotMeta } from './PopApp';
import { Slot } from './context';
import { Block } from '@/components/blocks/Cards';
import { ArticleBody } from '@/components/article/ArticleBody';
import { pollKeysOf, searchText } from '@/lib/content/feed';
import { PRESETS } from '@/lib/color';
import type { FeedData, MateriaCard } from '@/lib/content/types';
import { env } from '@/lib/env';

/** Página do feed (servidor): cards em HTML puro + ilhas interativas. */
export function FeedPage({ data, openId, initialCat, shared }: {
  data: FeedData; openId?: string; initialCat?: string;
  /** link compartilhado: o post vem primeiro; `homeIndex` é a posição dele na home (-1 = fora dela) */
  shared?: { id: string; homeIndex: number };
}) {
  const meta: SlotMeta[] = data.items.map((it) => ({
    id: it.id,
    slug: it.format === 'ad' ? undefined : it.slug,
    format: it.format,
    cats: it.format === 'ad' ? [] : it.cats,
    text: searchText(it),
    tone: it.format === 'ad' ? PRESETS.graphite : it.format === 'guide' ? it.pages[0]?.tone || it.tone : it.tone,
    isAd: it.format === 'ad',
    pollKeys: pollKeysOf(it),
  }));
  const articles: Record<string, { tone: (typeof PRESETS)['wine']; node: React.ReactNode; slug: string }> = {};
  for (const it of data.items) {
    if (it.format === 'materia') {
      articles[it.id] = {
        tone: it.tone,
        slug: it.slug,
        node: <ArticleBody it={it as MateriaCard} ads={{ mid: data.ads.articleMid, end: data.ads.articleEnd }} />,
      };
    }
  }
  return (
    <PopApp
      meta={meta}
      settings={data.settings}
      popular={data.popular}
      pinned={data.pinned}
      sideAd={data.ads.desktopSide}
      articles={articles}
      initialOpen={openId}
      initialCat={initialCat}
      shared={shared}
      siteUrl={env.siteUrl}
    >
      <h1 className="u-hidden-label">POPTime: cultura pop em cards</h1>
      {data.items.map((it, i) => (
        <Slot key={it.id} id={it.id}>
          <Block it={it} priority={i === 0} />
        </Slot>
      ))}
    </PopApp>
  );
}
