import { FeedPage } from '@/components/app/FeedPage';
import { getFeedData } from '@/lib/content/repo';
import { JsonLd, siteJsonLd } from '@/lib/seo';

// HTML em cache (ISR). Publicar no Studio invalida a tag "feed" na hora.
export const revalidate = 3600;

export default async function Home() {
  const data = await getFeedData();
  return (
    <>
      <JsonLd data={siteJsonLd()} />
      <FeedPage data={data} />
    </>
  );
}
