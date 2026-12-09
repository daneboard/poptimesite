#!/usr/bin/env node
/**
 * Conteúdos de exemplo no Supabase (todos os formatos, publicados, sem imagens: as fotos
 * entram pelo Studio). Nomes de artistas e participantes são fictícios.
 *
 *   node tools/seed-exemplo.mjs            cria/atualiza
 *   node tools/seed-exemplo.mjs --remover  apaga só o que este script criou (ids fixos)
 *
 * Lê SUPABASE_URL e SUPABASE_SECRET_KEY do ambiente ou do .env.local.
 */
import fs from 'node:fs';

const env = { ...process.env };
if (fs.existsSync('.env.local')) {
  for (const l of fs.readFileSync('.env.local', 'utf8').split('\n')) {
    const i = l.indexOf('=');
    if (i > 0 && !env[l.slice(0, i)]) env[l.slice(0, i)] = l.slice(i + 1).trim();
  }
}
const URL0 = env.SUPABASE_URL, KEY = env.SUPABASE_SECRET_KEY;
if (!URL0 || !KEY) { console.error('Faltam SUPABASE_URL / SUPABASE_SECRET_KEY'); process.exit(1); }
const H = { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' };
async function api(path, opts = {}) {
  const r = await fetch(URL0 + '/rest/v1/' + path, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`${opts.method || 'GET'} ${path}: ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}
const upsert = (table, rows, conflict) => api(`${table}${conflict ? '?on_conflict=' + conflict : ''}`, {
  method: 'POST', body: JSON.stringify(rows), headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
});

const id = (n) => `e0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ph = (label, kind = 'photo') => ({ kind, label });
const RX = ['Real demais', 'Hmm', 'Discordo'];
const TERMO = ['Concordo', 'Em partes', 'Discordo'];
const hoursAgo = (h) => new Date(Date.now() - h * 3600_000).toISOString();

/** votações com contagens iniciais: [chave, rótulos, contagens, tipo] */
const polls = [];
const poll = (cid, name, labels, counts, kind = 'poll') => {
  const key = `${cid}:${name}`;
  polls.push({ key, content_id: cid, kind, labels, counts });
  return kind === 'rating' ? { key, rating: true } : { key, labels };
};

const C = [];
const add = (n, row, data, authors = []) => C.push({ id: id(n), ...row, data: data(id(n)), authors, h: n });

add(1, { format: 'guide', slug: 'a-ascensao-e-queda-dos-fandoms', title: 'A ascensão e queda dos fandoms', kicker: 'Guide', dek: 'De fã-clube com carteirinha a guerra de hashtags: como ser fã virou competição.', tone: 'lilac', categories: ['alta', 'internet'], keywords: ['fandom', 'fãs', 'internet', 'streaming', 'cultura'] }, (c) => ({
  pages: [
    { type: 'cover', tone: 'lilac', media: ph('Vídeo ou foto de capa'), chaptersLabel: '7 capítulos' },
    { type: 'text', tone: 'lemon', media: ph('Foto anos 2000', 'archive'), label: '02 · Replay', title: 'Quando ser fã era divertido', text: 'Fã-clube com carteirinha, fórum de madrugada, pôster de revista na parede. Coleção e encontro, não placar.', reactions: poll(c, 'r1', RX, [182, 64, 21], 'reaction') },
    { type: 'data', tone: 'mint', media: ph('GIF ilustrativo', 'gif'), label: '03 · Dados', title: 'A popularidade virou competição', bars: [{ h: 30, op: 0.25 }, { h: 48, op: 0.45 }, { h: 72, op: 0.7 }, { h: 96, op: 1 }], source: 'Gráfico ilustrativo · menções por semana' },
    { type: 'ad', tone: 'graphite' },
    { type: 'poll', tone: 'coral', media: ph('GIF de treta de fã', 'gif'), label: '04 · Enquete', title: 'Você já brigou na internet por um artista?', poll: poll(c, 'p1', ['Sim, várias vezes', 'Uma vez só', 'Nunca'], [388, 214, 190]) },
    { type: 'versus', tone: 'sky', label: '05 · Versus', title: 'Quem te convenceu? Toque na foto.', a: { name: 'Daniel', line: 'Ser fã virou obrigação.', media: ph('Daniel') }, b: { name: 'Luiz', line: 'A internet só deixou visível.', media: ph('Luiz') }, poll: poll(c, 'vs', ['Daniel', 'Luiz'], [260, 244]) },
    { type: 'opinion', tone: 'wine', media: ph('Trecho em vídeo', 'video'), label: '06 · Opinião', quote: '“O problema não é ser fã. É transformar gosto em disputa.”', reactions: poll(c, 'r2', RX, [140, 77, 39], 'reaction') },
    { type: 'community', tone: 'sand', label: '07 · Comunidade', title: 'E você, concorda?', poll: poll(c, 'termo', TERMO, [302, 265, 98]), highlight: { handle: '@marimusic · selecionado', text: 'Eu só queria ouvir o álbum em paz, não defender ele no tribunal.' } },
  ],
}), ['daniel', 'luiz']);

add(2, { format: 'enquete', slug: 'qual-foi-a-melhor-decada-do-pop', title: 'Qual foi a melhor década do pop?', kicker: 'Enquete · sem cadastro', tone: 'sunset', categories: ['musica'], keywords: ['década', 'anos 2000', 'anos 2010', 'anos 2020', 'pop'] }, (c) => ({
  poll: poll(c, 'main', ['Anos 2000', 'Anos 2010', 'Anos 2020'], [412, 538, 297]),
}));

add(3, { format: 'materia', slug: 'o-pop-perdeu-suas-grandes-divas', title: 'O pop perdeu suas grandes divas?', kicker: 'Opinião impopular', dek: 'Toda década teve a sua. Hoje são mil estrelas em mil telas.', tone: 'wine', categories: ['alta', 'musica'], keywords: ['divas', 'opinião', 'pop', 'luiz'], read_minutes: 4 }, (c) => ({
  body: [
    { type: 'p', text: 'Toda década teve a sua: a artista que parava o país com um clipe, uma performance, uma era inteira. Hoje o pop tem mais estrelas do que nunca, só que espalhadas em mil telas ao mesmo tempo.' },
    { type: 'media', media: ph('GIF no meio do texto', 'gif') },
    { type: 'p', text: 'Talvez o que tenha mudado não sejam as divas, e sim o palco. Sem um lugar onde todo mundo assiste à mesma coisa, fica difícil existir consenso.' },
    { type: 'ad', slot: 'article_mid' },
    { type: 'quote', text: '“A diva não sumiu. O que sumiu foi o horário nobre.”' },
    { type: 'p', text: 'A pergunta, então, é outra: a gente ainda quer um ícone que fale com todo mundo, ou prefere o nicho que fala só com a gente?' },
    { type: 'media', media: ph('Vídeo incorporado', 'video') },
    { type: 'termometro', poll: poll(c, 'termo', TERMO, [221, 340, 189]) },
    { type: 'ad', slot: 'article_end' },
  ],
}), ['luiz']);

add(4, { format: 'flash', slug: 'festival-de-verao-anuncia-line-up', title: 'Festival de verão anuncia line-up com 40 atrações', kicker: 'Flash', tone: 'graphite', categories: ['alta', 'musica'], keywords: ['festival', 'show', 'turnê', 'ingressos', 'verão'] }, () => ({
  bullets: ['Três dias em março, em São Paulo', 'Pré-venda começa na quinta, às 10h', 'Headliners ainda em segredo: a organização promete surpresa'],
}), ['daniel']);

add(5, { format: 'versus', slug: 'remake-e-falta-de-ideia-ou-homenagem', title: 'Remake é falta de ideia ou homenagem?', kicker: 'Daniel vs. Luiz', tone: 'sky', categories: ['alta', 'cinema'], keywords: ['remake', 'cinema', 'filme', 'reboot'] }, (c) => ({
  a: { name: 'Daniel', line: 'O novo nunca ganha espaço.', media: ph('Foto Daniel') },
  b: { name: 'Luiz', line: 'Apresenta um clássico de novo.', media: ph('Foto Luiz') },
  poll: poll(c, 'main', ['Daniel', 'Luiz'], [276, 301]),
}), ['daniel', 'luiz']);

add(6, { format: 'quiz', slug: 'pop-quiz-diario', title: 'POP Quiz diário', kicker: 'POP Quiz diário', tone: 'lemon', categories: ['realities', 'musica', 'cinema'], keywords: ['quiz', 'bbb', 'oscar', 'clipes'] }, () => ({
  questions: [
    { q: 'Em que ano estreou o Big Brother Brasil?', o: ['2000', '2002', '2004', '2006'], c: 1, media: ph('GIF da pergunta', 'gif') },
    { q: 'Quem lançou "Bad Romance"?', o: ['Katy Perry', 'Rihanna', 'Lady Gaga', 'Kesha'], c: 2, media: ph('GIF da pergunta', 'gif') },
    { q: 'Qual filme venceu o Oscar de Melhor Filme na cerimônia de 2020?', o: ['Coringa', '1917', 'Parasita', 'Ford vs Ferrari'], c: 2, media: ph('GIF da pergunta', 'gif') },
    { q: 'Qual álbum da Beyoncé saiu de surpresa em dezembro de 2013?', o: ['4', 'Lemonade', 'Beyoncé', 'Renaissance'], c: 2, media: ph('GIF da pergunta', 'gif') },
    { q: 'Qual destes não é um reality show brasileiro?', o: ['A Fazenda', 'De Férias com o Ex', 'Casa Kalimann', 'Love Island'], c: 3, media: ph('GIF da pergunta', 'gif') },
  ],
  resultMedia: ph('GIF de comemoração', 'gif'),
  verdicts: ['Bora pro Radar!', 'Esquenta que melhora', 'Na média do pop', 'Fã de carteirinha', 'Quase enciclopédia', 'Lenda do pop'],
}));

add(7, { format: 'ranking', slug: 'top-5-do-pop-da-semana', title: 'Top 5 do pop da semana', kicker: 'Ranking da comunidade', tone: 'mint', categories: ['musica', 'alta'], keywords: ['ranking', 'top 5', 'músicas', 'semana'] }, (c) => {
  const items = [['Luz de Neon', 'Marina Vale'], ['Depois das Três', 'Kiko & Os Satélites'], ['Vidro', 'Marina Vale'], ['Sem Filtro', 'Duda Prado'], ['Maré Alta', 'Banda Coral']];
  return { items: items.map(([title, artist]) => ({ title, artist, media: ph('', 'audio') })), poll: poll(c, 'main', items.map((x) => x[0]), [96, 81, 64, 40, 22]) };
});

add(8, { format: 'album', slug: 'noites-de-vidro-marina-vale', title: 'Noites de Vidro · Marina Vale', kicker: 'Álbum da semana · crítica', tone: 'coral', categories: ['musica'], keywords: ['álbum', 'crítica', 'marina vale', 'noites de vidro'] }, (c) => ({
  scoreLabel: '8,5', rating: poll(c, 'rating', ['1', '2', '3', '4', '5'], [6, 11, 38, 71, 44], 'rating'),
}), ['luiz']);

add(9, { format: 'paredao', slug: 'paredao-quem-voce-quer-que-saia', title: 'Quem você quer que saia?', kicker: 'POP Reality · paredão', tone: 'ocean', categories: ['realities', 'alta'], keywords: ['bbb', 'paredão', 'reality', 'eliminação'] }, (c) => ({
  options: [{ name: 'Bruna', media: ph('Foto Bruna') }, { name: 'Caio', media: ph('Foto Caio') }, { name: 'Duda', media: ph('Foto Duda') }],
  poll: poll(c, 'main', ['Bruna', 'Caio', 'Duda'], [1840, 1215, 2390]),
  note: 'Toque na foto. Opinião de quem votou na POPTime, não o voto oficial.',
}));

add(10, { format: 'radar', slug: '3-coisas-para-esta-semana', title: '3 coisas para esta semana', kicker: 'Radar · indicações', tone: 'sand', categories: ['musica', 'cinema', 'internet'], keywords: ['radar', 'indicação', 'série', 'álbum', 'semana'] }, () => ({
  items: [
    { label: '01 · Para ouvir', title: 'Noites de Vidro, da Marina Vale', media: ph('Capa', 'audio') },
    { label: '02 · Para maratonar', title: 'Cidade Submersa, 2ª temporada', media: ph('Pôster ou trailer', 'video') },
    { label: '03 · A internet não esquece', title: 'O meme do gato que canta pagode', media: ph('GIF viral', 'gif') },
  ],
}));

add(11, { format: 'materia', slug: 'por-que-todo-mundo-voltou-a-ouvir-pagode-dos-anos-90', title: 'Por que todo mundo voltou a ouvir pagode dos anos 90?', kicker: 'Replay', dek: 'Das playlists de academia ao karaokê do escritório: a nostalgia tem trilha sonora.', tone: 'sunset', categories: ['musica', 'alta'], keywords: ['pagode', 'anos 90', 'nostalgia', 'replay'], read_minutes: 3 }, (c) => ({
  body: [
    { type: 'p', text: 'Basta um cavaquinho nos primeiros segundos para a roda se formar. As faixas que tocavam no rádio do carro dos pais voltaram aos rankings, agora puxadas por vídeos curtos e festas temáticas.' },
    { type: 'quote', text: '“Nostalgia é a única moda que nunca sai de moda.”' },
    { type: 'p', text: 'Para quem viveu a época, é memória afetiva. Para quem nasceu depois, é descoberta: um som feito para cantar junto, sem vergonha de errar a letra.' },
    { type: 'ad', slot: 'article_mid' },
    { type: 'p', text: 'O efeito já aparece na agenda de shows: turnês de reencontro esgotam em horas e grupos antigos ganham público novo.' },
    { type: 'termometro', poll: poll(c, 'termo', TERMO, [410, 120, 57]) },
  ],
}), ['daniel']);

add(12, { format: 'enquete', slug: 'qual-reality-voce-nao-perde', title: 'Qual reality você não perde?', kicker: 'Enquete · sem cadastro', tone: 'mint', categories: ['realities'], keywords: ['reality', 'bbb', 'a fazenda', 'de férias com o ex'] }, (c) => ({
  poll: poll(c, 'main', ['BBB', 'A Fazenda', 'De Férias com o Ex', 'Nenhum, só vejo os memes'], [690, 312, 221, 405]),
}));

add(13, { format: 'flash', slug: 'serie-cidade-submersa-ganha-segunda-temporada', title: 'Cidade Submersa ganha segunda temporada', kicker: 'Flash', tone: 'ocean', categories: ['cinema', 'internet'], keywords: ['série', 'cidade submersa', 'temporada', 'streaming'] }, () => ({
  bullets: ['Estreia prevista para abril', 'Elenco principal confirmado', 'Primeiro teaser sai na sexta'],
}), ['luiz']);

const PINNED = { key: 'fixa:maior-reality', title: 'BBB ainda é o maior reality do Brasil?', labels: ['Sim, ainda é', 'Não mais', 'Depende da edição'], counts: [620, 280, 190] };

async function remover() {
  const ids = C.map((c) => c.id);
  await api(`contents?id=in.(${ids.join(',')})`, { method: 'DELETE' });
  await api(`polls?key=eq.${encodeURIComponent(PINNED.key)}`, { method: 'DELETE' });
  const s = (await api('settings?id=eq.1&select=data'))[0];
  if (s?.data?.pinnedPoll?.key === PINNED.key) await api('settings?id=eq.1', { method: 'PATCH', body: JSON.stringify({ data: { ...s.data, pinnedPoll: null } }) });
  console.log(`Removidos ${ids.length} conteúdos de exemplo.`);
}

async function criar() {
  // autores (Daniel ↔ perfil do admin com esse nome)
  await upsert('authors', [
    { slug: 'daniel', name: 'Daniel', role_label: 'Cofundador · editor', bio: 'Escreve sobre pop, internet e os fandoms que movem as duas coisas.' },
    { slug: 'luiz', name: 'Luiz', role_label: 'Cofundador · editor', bio: 'Crítico de música e defensor oficial das opiniões impopulares.' },
  ], 'slug');
  const authors = Object.fromEntries((await api('authors?select=id,slug&slug=in.(daniel,luiz)')).map((a) => [a.slug, a.id]));
  const prof = await api('profiles?select=id,display_name,author_id&author_id=is.null');
  for (const p of prof) {
    const slug = (p.display_name || '').trim().toLowerCase();
    if (authors[slug]) await api(`profiles?id=eq.${p.id}`, { method: 'PATCH', body: JSON.stringify({ author_id: authors[slug] }) });
  }

  // conteúdos (publicados, do mais novo para o mais antigo na ordem acima)
  for (const c of C) {
    const { authors: au, h, ...row } = c;
    await upsert('contents', [{ ...row, color_mode: 'preset', status: 'published', published_at: hoursAgo(h), publish_at: null, dek: row.dek || null, read_minutes: row.read_minutes || null }], 'id');
    await api(`content_authors?content_id=eq.${c.id}`, { method: 'DELETE' });
    if (au.length) await upsert('content_authors', au.map((s, position) => ({ content_id: c.id, author_id: authors[s], position })));
  }

  // votações + contagens iniciais
  polls.push({ key: PINNED.key, content_id: null, kind: 'poll', labels: PINNED.labels, counts: PINNED.counts });
  await upsert('polls', polls.map(({ counts, ...p }) => p), 'key');
  await upsert('poll_counts', polls.flatMap((p) => p.counts.map((count, option) => ({ key: p.key, option, count }))), 'key,option');

  // mais lidos (até o GA4 calcular) e enquete fixada no desktop
  await upsert('popular', [3, 9, 1, 5, 4].map((n, i) => ({ rank: i + 1, content_id: id(n), score: 100 - i * 10 })), 'rank');
  const s = (await api('settings?id=eq.1&select=data'))[0];
  await api('settings?id=eq.1', { method: 'PATCH', body: JSON.stringify({ data: { ...s.data, pinnedPoll: { key: PINNED.key, title: PINNED.title } } }) });

  console.log(`Criados/atualizados ${C.length} conteúdos, ${polls.length} votações, 2 autores.`);
}

await (process.argv.includes('--remover') ? remover() : criar());
