import { FeedPage } from '@/components/app/FeedPage';
import { getFeedData, liveDataOnly } from '@/lib/content/repo';
import { JsonLd, siteJsonLd } from '@/lib/seo';

// HTML em cache (ISR). Publicar no Studio invalida a tag "feed" na hora.
export const revalidate = 3600;

export default async function Home() {
  await liveDataOnly();
  const data = await getFeedData();
  return (
    <>
      <JsonLd data={siteJsonLd()} />
      <FeedPage data={data} />
    </>
  );
}
