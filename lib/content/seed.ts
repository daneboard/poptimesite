/**
 * Conteúdo de exemplo = exatamente o que o protótipo mostra (app-mobile.dc.html e
 * desktop.dc.html). Usado quando o Supabase ainda não está configurado e nos testes
 * visuais. Os textos entre [colchetes] são para preencher depois (HANDOFF.md).
 */
import { PRESETS } from '@/lib/color';
import type { Author, FeedData, FeedItem, Media } from './types';

const m = (kind: Media['kind'], label: string, credit?: string): Media => ({ kind, label, credit, alt: label });

const daniel: Author = { id: 'a-daniel', slug: 'daniel', name: 'Daniel' };
const luiz: Author = { id: 'a-luiz', slug: 'luiz', name: 'Luiz' };
const T = PRESETS;
const now = new Date().toISOString();
const twoHoursAgo = new Date(Date.now() - 2 * 3600_000).toISOString();
const rx = (key: string, i: number) => ({
  key,
  labels: ['Real demais', 'Hmm', 'Discordo'],
  counts: [0, 1, 2].map((j) => 40 + ((i * 53 + j * 31) % 120)),
});

export const SEED_ITEMS: FeedItem[] = [
  {
    format: 'guide', id: 'guide', slug: 'a-ascensao-e-queda-dos-fandoms',
    title: 'A ascensão e queda dos fandoms', kicker: 'Guide', tone: T.lilac, toneKey: 'lilac',
    cats: ['alta', 'internet'], keywords: ['guide', 'fandoms', 'fã', 'fãs', 'cultura', 'streaming', 'daniel', 'luiz', 'internet'],
    authors: [daniel, luiz], publishedAt: now,
    pages: [
      { type: 'cover', tone: T.lilac, media: m('video', 'Vídeo ou foto de capa', 'Vídeo: [crédito]'), chaptersLabel: '7 capítulos' },
      { type: 'text', tone: T.lemon, media: m('archive', 'Foto anos 2000'), label: '02 · Replay', title: 'Quando ser fã era divertido',
        text: 'Fã-clube com carteirinha, fórum de madrugada, pôster de revista na parede. Coleção e encontro, não placar.', reactions: rx('guide:c1', 1) },
      { type: 'data', tone: T.mint, media: m('gif', 'GIF ilustrativo'), label: '03 · Dados', title: 'A popularidade virou competição',
        bars: [{ h: 30, op: 0.25 }, { h: 48, op: 0.45 }, { h: 72, op: 0.7 }, { h: 96, op: 1 }], source: 'Gráfico ilustrativo · fonte: [a definir]' },
      { type: 'ad', tone: T.graphite },
      { type: 'poll', tone: T.coral, media: m('gif', 'GIF de treta de fã'), label: '04 · Enquete', title: 'Você já brigou na internet por um artista?',
        poll: { key: 'guide:gPoll', labels: ['Sim, várias vezes', 'Uma vez só', 'Nunca'], counts: [388, 214, 190] } },
      { type: 'versus', tone: T.sky, label: '05 · Versus', title: 'Quem te convenceu? Toque na foto.',
        a: { name: 'Daniel', line: 'Ser fã virou obrigação.', media: m('photo', 'Daniel') },
        b: { name: 'Luiz', line: 'A internet só deixou visível.', media: m('photo', 'Luiz') },
        poll: { key: 'guide:gVs', labels: ['Daniel', 'Luiz'], counts: [260, 244] } },
      { type: 'opinion', tone: T.wine, media: m('video', 'Trecho em vídeo'), label: '06 · Opinião',
        quote: '“O problema não é ser fã. É transformar gosto em disputa.”', reactions: rx('guide:c5', 5) },
      { type: 'community', tone: T.sand, label: '07 · Comunidade', title: 'E você, concorda?',
        poll: { key: 'guide:termo', labels: ['Concordo', 'Em partes', 'Discordo'], counts: [302, 265, 98] },
        highlight: { handle: '@leitor · selecionado', text: '[Comentário de leitor selecionado]' } },
    ],
  },
  {
    format: 'enquete', id: 'decada', slug: 'qual-foi-a-melhor-decada-do-pop',
    title: 'Qual foi a melhor década do pop?', kicker: 'Enquete · sem cadastro', tone: T.sunset, toneKey: 'sunset',
    cats: ['musica'], keywords: ['enquete', 'década', 'pop', 'anos', '2000', '2010', '2020', 'música'], authors: [], publishedAt: now,
    media: m('gif', 'GIF da enquete'),
    poll: { key: 'decada:main', labels: ['Anos 2000', 'Anos 2010', 'Anos 2020'], counts: [412, 538, 297] },
  },
  {
    format: 'materia', id: 'divas', slug: 'o-pop-perdeu-suas-grandes-divas',
    title: 'O pop perdeu suas grandes divas?', kicker: 'Opinião impopular', tone: T.wine, toneKey: 'wine',
    cats: ['alta', 'musica'], keywords: ['opinião', 'impopular', 'divas', 'pop', 'luiz', 'música', 'matéria'], authors: [luiz], publishedAt: now,
    media: m('photo', 'Foto da matéria', 'Foto: [agência / fotógrafo]'),
    hero: m('photo', 'Mídia de abertura', 'Foto: [agência / fotógrafo]'),
    dek: 'Toda década teve a sua. Hoje são mil estrelas em mil telas.',
    readMin: 4,
    body: [
      { type: 'p', text: 'Toda década teve a sua: a artista que parava o país com um clipe, uma performance, uma era inteira. Hoje o pop tem mais estrelas do que nunca, só que espalhadas em mil telas ao mesmo tempo.' },
      { type: 'media', media: m('gif', 'GIF no meio do texto', 'GIF: [fonte]'), height: 210 },
      { type: 'p', text: 'Talvez o que tenha mudado não sejam as divas, e sim o palco. Sem um lugar onde todo mundo assiste à mesma coisa, fica difícil existir consenso.' },
      { type: 'ad', slot: 'article_mid' },
      { type: 'quote', text: '“A diva não sumiu. O que sumiu foi o horário nobre.”' },
      { type: 'p', text: 'A pergunta, então, é outra: a gente ainda quer um ícone que fale com todo mundo, ou prefere o nicho que fala só com a gente?' },
      { type: 'media', media: m('video', 'Vídeo incorporado'), height: 220 },
      { type: 'termometro', poll: { key: 'divas:termo', labels: ['Concordo', 'Em partes', 'Discordo'], counts: [221, 340, 189] } },
      { type: 'ad', slot: 'article_end' },
    ],
  },
  {
    format: 'flash', id: 'flash', slug: 'artista-confirma-turne-no-brasil',
    title: '[Artista] confirma turnê no Brasil', kicker: 'Flash', tone: T.graphite, toneKey: 'graphite',
    cats: ['alta', 'musica'], keywords: ['flash', 'notícia', 'turnê', 'show', 'brasil', 'ingressos', 'música'], authors: [daniel], publishedAt: twoHoursAgo,
    media: m('video', 'Vídeo do anúncio'),
    bullets: ['[Datas e cidades]', '[Venda de ingressos]', '[O que esperar do show]'],
  },
  {
    format: 'versus', id: 'vs', slug: 'remake-e-falta-de-ideia-ou-homenagem',
    title: 'Remake é falta de ideia ou homenagem?', kicker: 'Daniel vs. Luiz', tone: T.sky, toneKey: 'sky',
    cats: ['alta', 'cinema'], keywords: ['versus', 'remake', 'cinema', 'filme', 'daniel', 'luiz'], authors: [daniel, luiz], publishedAt: now,
    a: { name: 'Daniel', line: 'O novo nunca ganha espaço.', media: m('photo', 'Foto Daniel') },
    b: { name: 'Luiz', line: 'Apresenta um clássico de novo.', media: m('photo', 'Foto Luiz') },
    poll: { key: 'vs:main', labels: ['Daniel', 'Luiz'], counts: [276, 301] },
  },
  {
    format: 'quiz', id: 'quiz', slug: 'pop-quiz-diario',
    title: 'POP Quiz diário', kicker: 'POP Quiz diário', tone: T.lemon, toneKey: 'lemon',
    cats: ['realities', 'musica', 'cinema'], keywords: ['quiz', 'bbb', 'big brother', 'lady gaga', 'oscar', 'parasita', 'anitta', 'beyoncé'], authors: [], publishedAt: now,
    questions: [
      { q: 'Em que ano estreou o Big Brother Brasil?', o: ['2000', '2002', '2004', '2006'], c: 1, media: m('gif', 'GIF da pergunta') },
      { q: 'Quem lançou "Bad Romance"?', o: ['Katy Perry', 'Rihanna', 'Lady Gaga', 'Kesha'], c: 2, media: m('gif', 'GIF da pergunta') },
      { q: 'Qual filme venceu o Oscar de Melhor Filme na cerimônia de 2020?', o: ['Coringa', '1917', 'Parasita', 'Ford vs Ferrari'], c: 2, media: m('gif', 'GIF da pergunta') },
      { q: 'Com qual música Anitta chegou ao topo do ranking global do Spotify em 2022?', o: ['Girl from Rio', 'Envolver', 'Vai Malandra', 'Downtown'], c: 1, media: m('gif', 'GIF da pergunta') },
      { q: 'Qual álbum da Beyoncé saiu de surpresa em dezembro de 2013?', o: ['4', 'Lemonade', 'Beyoncé', 'Renaissance'], c: 2, media: m('gif', 'GIF da pergunta') },
    ],
    resultMedia: m('gif', 'GIF de comemoração'),
    verdicts: ['Bora pro Radar!', 'Esquenta que melhora', 'Na média do pop', 'Fã de carteirinha', 'Quase enciclopédia', 'Lenda do pop'],
  },
  {
    format: 'ranking', id: 'ranking', slug: 'top-5-do-pop-da-semana',
    title: 'Top 5 do pop da semana', kicker: 'Ranking da comunidade', tone: T.mint, toneKey: 'mint',
    cats: ['musica', 'alta'], keywords: ['ranking', 'top', '5', 'músicas', 'semana', 'comunidade'], authors: [], publishedAt: now,
    items: [1, 2, 3, 4, 5].map((n) => ({ title: `[Música ${n}]`, artist: '[Artista]', media: m('audio', '') })),
    poll: { key: 'ranking:main', labels: ['1', '2', '3', '4', '5'], counts: [0, 0, 0, 0, 0] },
  },
  {
    format: 'album', id: 'album', slug: 'album-da-semana',
    title: '[Álbum] · [Artista]', kicker: 'Álbum da semana · crítica', tone: T.coral, toneKey: 'coral',
    cats: ['musica'], keywords: ['álbum', 'da', 'semana', 'nota', 'crítica', 'luiz', 'música'], authors: [luiz], publishedAt: now,
    media: m('audio', 'Capa do álbum'), scoreLabel: '[x]',
    rating: { key: 'album:rating', counts: [6, 11, 38, 71, 44] },
  },
  {
    format: 'paredao', id: 'bbb', slug: 'paredao-quem-voce-quer-que-saia',
    title: 'Quem você quer que saia?', kicker: 'POP Reality · paredão', tone: T.ocean, toneKey: 'ocean',
    cats: ['realities', 'alta'], keywords: ['bbb', 'big brother', 'paredão', 'reality', 'participante'], authors: [], publishedAt: now,
    options: [{ name: 'Participante A', media: m('photo', 'Foto A') }, { name: 'Participante B', media: m('photo', 'Foto B') }, { name: 'Participante C', media: m('photo', 'Foto C') }],
    poll: { key: 'bbb:main', labels: ['Participante A', 'Participante B', 'Participante C'], counts: [1840, 1215, 2390] },
    note: 'Toque na foto. Opinião de quem votou na POPTime, não o voto oficial.',
  },
  {
    format: 'radar', id: 'radar', slug: '3-coisas-para-esta-semana',
    title: '3 coisas para esta semana', kicker: 'Radar · indicações', tone: T.sand, toneKey: 'sand',
    cats: ['musica', 'cinema', 'internet'], keywords: ['radar', 'série', 'álbum', 'internet', 'indicação', 'semana', 'trailer'], authors: [], publishedAt: now,
    items: [
      { label: '01 · Para ouvir', title: '[Álbum da semana]', media: m('audio', 'Capa') },
      { label: '02 · Para maratonar', title: '[Série da semana]', media: m('video', 'Pôster ou trailer') },
      { label: '03 · A internet não esquece', title: '[Curiosidade]', media: m('gif', 'GIF viral') },
    ],
  },
];

export const SEED_FEED: Omit<FeedData, 'items'> = {
  settings: {
    tintPercent: 30,
    hintSeconds: 4,
    glass: true,
    photoBlend: false,
    toss: true,
    desktopKeys: true,
    colorMode: 'preset',
    pills: [
      { key: 'all', label: 'Para você', visible: true },
      { key: 'alta', label: 'Em alta', visible: true },
      { key: 'musica', label: 'Música', visible: true },
      { key: 'realities', label: 'Realities', visible: true },
      { key: 'cinema', label: 'Cinema', visible: true },
      { key: 'internet', label: 'Internet', visible: true },
    ],
    noResultSuggestions: ['BBB', 'divas', 'remake', 'quiz', 'turnê'],
    synonyms: [{ from: 'big brother', to: 'bbb' }, { from: 'diva', to: 'divas' }, { from: 'show', to: 'turnê' }, { from: 'fandom', to: 'fãs' }],
  },
  popular: [
    { id: 'divas', formatLabel: 'Matéria', title: 'O pop perdeu suas grandes divas?', media: m('photo', '') },
    { id: 'bbb', formatLabel: 'BBB', title: 'Paredão: quem você quer que saia?', media: m('photo', '') },
    { id: 'guide', formatLabel: 'Guide', title: 'A ascensão e queda dos fandoms', media: m('photo', '') },
    { id: 'vs', formatLabel: 'Versus', title: 'Remake é falta de ideia ou homenagem?', media: m('photo', '') },
    { id: 'flash', formatLabel: 'Flash', title: '[Artista] confirma turnê no Brasil', media: m('photo', '') },
  ],
  pinned: {
    title: 'BBB ainda é o maior reality do Brasil?',
    poll: { key: 'fixa:main', labels: ['Sim, ainda é', 'Não mais', 'Depende da edição'], counts: [620, 280, 190] },
  },
  ads: {
    guideChapter: { id: 'house-guide', kind: 'house', label: 'Anúncio entre capítulos' },
    articleMid: { id: 'house-mid', kind: 'house', label: 'Anúncio no meio da matéria' },
    articleEnd: { id: 'house-end', kind: 'house', label: 'Anúncio de fim de matéria' },
    desktopSide: { id: 'house-side', kind: 'house', label: 'Anúncio 300×250' },
  },
};

/** Criativo do card de feed na posição do protótipo. */
export const SEED_FEED_AD = { id: 'house-feed', kind: 'house' as const, label: 'Criativo 9:16 · foto, GIF ou vídeo' };

/** Contagens iniciais para o armazenamento de votos em desenvolvimento. */
export function seedCounts(): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  const add = (k: string, c?: number[]) => { if (c) out[k] = c.slice(); };
  for (const it of SEED_ITEMS) {
    if (it.format === 'guide') {
      for (const p of it.pages) {
        if ((p.type === 'poll' || p.type === 'versus' || p.type === 'community') && p.poll) add(p.poll.key, p.poll.counts);
        if ((p.type === 'text' || p.type === 'opinion') && p.reactions) add(p.reactions.key, p.reactions.counts);
      }
    }
    if ('poll' in it && it.poll) add(it.poll.key, it.poll.counts);
    if (it.format === 'album') add(it.rating.key, it.rating.counts);
    if (it.format === 'materia') for (const b of it.body) if (b.type === 'termometro') add(b.poll.key, b.poll.counts);
  }
  add(SEED_FEED.pinned!.poll.key, SEED_FEED.pinned!.poll.counts);
  return out;
}
