import { getIndexItems, liveDataOnly } from '@/lib/content/repo';
import { abs, SITE_DESCRIPTION } from '@/lib/seo';
import { FORMAT_LABEL } from '@/lib/content/types';

export const revalidate = 3600;

/**
 * /llms.txt (llmstxt.org): resumo do site em Markdown para assistentes de IA, com os
 * conteúdos mais recentes. As páginas em si já trazem o texto completo no HTML.
 */
export async function GET() {
  await liveDataOnly();
  const items = (await getIndexItems()).slice(0, 100);
  const line = (s: string) => s.replace(/\s+/g, ' ').trim();
  const body = `# POPTime

> ${SITE_DESCRIPTION}

O POPTime é um site brasileiro de cultura pop em formato de cards: matérias de opinião, notícias rápidas (flash), guides em capítulos, enquetes, quiz, rankings, versus, paredão, crítica de álbum e radar de indicações. Conteúdo em português do Brasil, aberto, sem cadastro e sem paywall. Cada conteúdo tem endereço próprio em ${abs('/')}<slug>.

- Feed RSS: ${abs('/feed.xml')}
- Mapa do site: ${abs('/sitemap.xml')}
- Privacidade (LGPD): ${abs('/privacidade')}

## Conteúdos recentes

${items.map((i) => `- [${line(i.title)}](${abs('/' + i.slug)}): ${FORMAT_LABEL[i.format]}${i.description ? ' · ' + line(i.description) : ''}`).join('\n')}
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
