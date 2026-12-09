# POPTime: plano de implementação completo

Base: `poptime-handoff/` (HANDOFF.md + protótipos `.dc.html`).
Objetivo: colocar o POPTime no ar na Cloudflare, com Supabase (plano gratuito), mídias no R2, Google Analytics, cache agressivo, Core Web Vitals no verde e painel admin protegido por senha + Google Authenticator numa URL secreta.

**Regra nº 1: o design não muda.** Medidas, cores, textos, animações e comportamento saem dos protótipos. O CSS dos protótipos é portado literalmente, e não reinterpretado.

---

## 0. Escopo

### Entra
| Área | Fonte |
|---|---|
| App mobile: feed, 11 blocos, busca, editorias, matéria completa, guide, consentimento LGPD, dica "arraste pra cima", troca "jogada" | `design/app-mobile.dc.html` (fonte da verdade) |
| Desktop: 3 colunas, laterais (busca, editorias, anúncio, populares, enquete fixada), teclado ↑ ↓ Esc | `design/desktop.dc.html` |
| Studio (CMS): 10 formatos, editor, prévia card/completa, aba Publicação com horários e checklist | `design/studio.dc.html` |
| Admin: Visão geral, Conteúdos, Home e feed, Enquetes e votos, Publicidade, Comunidade, Autores e equipe, Busca e SEO, Configurações | `design/admin.dc.html` |
| Card de **paredão** no feed | Continua ativo, **sem link** para a Central BBB (comentário em `app-mobile.dc.html`, linhas 468–471) |

### Não entra agora (pausado ou inacabado)
- **Reality / Central BBB**: a página `design/pausado/central-bbb.dc.html`, a seção "Central BBB" do admin (gestão de participantes e status) e o anúncio "Patrocínio Central BBB" (a6).
- **Brinque / POP Lab**: `design/pausado/pop-lab.dc.html`.
- O que o próprio admin marca como **fase 3**: notificações push (PWA) e o fluxo do colunista convidado. O papel `colunista` já fica previsto no banco, mas sem tela.

> No admin, o atalho "Paredão: enquete aberta" (que hoje aponta para a seção BBB) passa a abrir **Enquetes e votos**. O paredão é cadastrado no Studio como formato "Paredão", com os participantes como opções com foto.

`prancheta-blocos.dc.html` é só referência para redes sociais e **não** é o visual do app.

---

## 1. Arquitetura

```
                    ┌──────────────── Cloudflare (zona poptime.com.br) ────────────────┐
 leitor ──HTTPS──▶  │ CDN + WAF + Bot Fight ─▶ Worker (Next.js via OpenNext)            │
                    │      │  cache de HTML por tag     │  ├─ ISR: R2 (incremental cache)│
                    │      │                            │  ├─ tags: D1                   │
                    │      │                            │  ├─ Rate Limiting binding      │
                    │      │                            │  └─ Cron Triggers              │
                    │ Workers Static Assets (JS/CSS/fontes com hash, imutáveis)        │
                    │ media.poptime.com.br ─▶ R2 (bucket de mídia, imutável)            │
                    │ Zaraz (GA4 no edge, com consentimento)                             │
                    │ Cloudflare Access (porteiro da URL do admin)                       │
                    └───────────────────────────────┬──────────────────────────────────┘
                                                    │ HTTP (PostgREST/RPC), só em cache miss e em gravações
                                              Supabase (Postgres + Auth com MFA TOTP)
```

### Decisões
| Tema | Escolha | Por quê |
|---|---|---|
| Framework | **Next.js (App Router, versão estável mais recente suportada pelo `@opennextjs/cloudflare`) + TypeScript** | É o que o handoff sugere. Server Components deixam o JS do cliente mínimo: o card é HTML do servidor e só as partes interativas viram "ilhas" client. |
| Deploy | **`@opennextjs/cloudflare` em Workers** (não Pages) | Caminho oficial da Cloudflare para Next. Inclui ISR com R2, tags em D1 e purga do CDN na revalidação. |
| CSS | **CSS Modules + `tokens.css` global, portados 1:1 do `<helmet><style>`** (sem Tailwind) | Copiar o CSS literalmente é a forma mais segura de garantir "igual". Traduzir para utilitários abre espaço para erro. |
| Banco | **Supabase Free**, acessado pelo Worker via `supabase-js` (HTTP) | Sem pool de conexões para gerenciar no edge. O navegador do leitor **nunca** fala direto com o Supabase. |
| Mídia | **R2 + domínio próprio `media.poptime.com.br`**, com otimização feita **no navegador do editor, antes do upload** | Custo zero de CPU no servidor, nenhum limite de transformações e arquivos finais já otimizados e imutáveis. Detalhes na seção 5. |
| Analytics | **GA4 via Cloudflare Zaraz** + Consent Mode v2 | O script do GA roda no edge, não no celular do leitor, o que protege o INP e o LCP. O consentimento usa o cartão LGPD do próprio design. |
| Login admin | **Supabase Auth (e-mail + senha) + MFA TOTP (Google Authenticator)**, numa URL secreta, atrás do **Cloudflare Access** | Quatro camadas: URL secreta, Access, senha e TOTP. Detalhes na seção 7. |

### ⚠️ Custo: a única recomendação paga
- **Workers Paid (US$ 5/mês).** O plano grátis limita cada requisição a **10 ms de CPU** e o pacote a 3 MiB comprimidos. Renderizar Next.js num cache miss passa disso com frequência, e o bundle do OpenNext fica perto do limite. O plano pago dá 30 s de CPU, 10 MiB de bundle e 10 milhões de requisições por mês.
- Todo o resto cabe no gratuito: Supabase Free, R2 (10 GB, sem custo de saída), D1, Zaraz, Access (até 50 usuários), Turnstile, WAF básico e Cron.
- **Plano B, se precisar ser R$ 0:** dá para tentar o Free com cache de HTML muito agressivo. Ainda assim haverá erros 1102 (limite de CPU) em cache miss, e não recomendo para produção.

---

## 2. Estrutura do repositório

```
poptimesite/
├─ poptime-handoff/                 # intocado (referência)
├─ app/
│  ├─ (site)/
│  │  ├─ layout.tsx                 # fontes, tokens, fundo dinâmico, Zaraz
│  │  ├─ page.tsx                   # feed (edição do dia)
│  │  ├─ [slug]/page.tsx            # permalink: feed abrindo naquele card / matéria aberta
│  │  ├─ e/[editoria]/page.tsx      # editoria indexável (mesma UI, pílula ativa)
│  │  └─ privacidade/page.tsx       # política LGPD (ver decisões em aberto)
│  ├─ (painel)/[k]/                 # admin + studio; `k` é validado contra ADMIN_PATH, senão 404
│  │  ├─ login/  mfa/  page.tsx (Visão geral)  conteudos/  studio/[id]/  feed/
│  │  ├─ enquetes/  publicidade/  comunidade/  equipe/  seo/  config/
│  ├─ api/
│  │  ├─ vote/  results/  react/  rate/  search/  beacon/
│  │  └─ painel/upload-url/  painel/revalidate/   (exigem sessão AAL2)
│  ├─ sitemap.ts  news-sitemap.xml/  robots.ts  manifest.ts
├─ components/
│  ├─ base/      Card, Media (fade + ícone de tipo + crédito), AuthorPill, Pill, SearchBar, Toast, Consent
│  ├─ feed/      Feed (snap), Background (cor/brilho/faixas), PeekHint, useActiveCard
│  ├─ blocks/    Guide, Enquete, Materia, Flash, Ad, Versus, Quiz, Ranking, Album, Paredao, Radar
│  ├─ article/   ArticleView (clip-path), ReadingProgress, Termometro, Quote
│  ├─ desktop/   SideLeft, SidePopular, SidePinnedPoll
│  └─ painel/    (UI do admin/studio, portada de admin.dc / studio.dc)
├─ lib/  color.ts (mix, rgba, contraste)  search.ts (norm sem acento + sinônimos)
│        supabase/ (server client, tipos gerados)  votes.ts  device.ts  cache-tags.ts  media/
├─ styles/ tokens.css  base.css (portado)  painel.css
├─ public/fonts/  (woff2 com subset: Mona Sans, Thunder/Barlow Condensed)
├─ supabase/ migrations/  seed.sql  config.toml
├─ worker/ index.ts                 # envolve o handler OpenNext + `scheduled()` (crons)
├─ tools/dc-shim/                   # mini-runtime que renderiza os .dc.html (referência visual)
├─ tests/ unit/  e2e/  visual/
├─ open-next.config.ts  wrangler.jsonc  next.config.ts
└─ .github/workflows/ ci.yml  deploy.yml  backup.yml
```

---

## 3. Banco de dados (Supabase Free)

### Tabelas
```sql
profiles        (id uuid pk → auth.users, display_name, role: 'admin'|'editor'|'colunista', author_id)
authors         (id, slug, name, avatar_media_id, bio, role_label)
media           (id, kind: photo|gif|video|audio|file, r2_key_base, variants jsonb, width, height,
                 duration_s, poster_media_id, dominant_color, text_color, thumbhash, alt, credit,
                 bytes, created_by, created_at)
contents        (id, format: materia|guide|flash|enquete|versus|quiz|ranking|album|paredao|radar|ad,
                 slug unique, title, kicker, dek, seo_title, seo_description, cover_media_id,
                 color_mode: auto|preset, tone, categories text[], keywords text[],
                 status: draft|scheduled|published|archived, publish_at, published_at,
                 body jsonb, pages jsonb, options jsonb,  -- options com id estável
                 closes_at, reading_minutes, search tsvector (gerado, unaccent), updated_at, updated_by)
content_authors (content_id, author_id, position)
polls_counts    (content_id, poll_key, option_id, count bigint)   -- contadores agregados
votes           (content_id, poll_key, option_id, device_hash, ip_hash, created_at,
                 unique(content_id, poll_key, device_hash))
ratings         (content_id, device_hash, stars 1..5, unique(content_id, device_hash))
reactions       (content_id, chapter_key, reaction_idx, device_hash, unique(content_id, chapter_key, device_hash))
feed_editions   (date pk, order uuid[], hidden uuid[], pinned_guide_id)
settings        (id=1, data jsonb)   -- tintPercent, hintSeconds, glass, photoBlend, toss, desktopKeys,
                                     -- pills[{key,label,visible}], noResultSuggestions[], popularMode,
                                     -- popularManual[], pinnedPollId, adEvery, pinGuide, mixFormats,
                                     -- reactivate, colorMode (auto|preset|neutro), abuse{oneVote,rate,captcha,
                                     -- closeBeforeResult}, integrations{ga,lgpd,uol}
ad_slots        (key pk: feed|chapters|article_mid|article_end|desktop_side, enabled, provider, config jsonb)
moderation      (id, kind: pauta|comentario|alerta, text, meta jsonb, status, created_at)
synonyms        (from_term, to_term)
popular_cache   (rank, content_id, computed_at)
audit_log       (id, actor, action, entity, entity_id, diff jsonb, at)
```
- **`poll_key`**: um único conteúdo pode ter várias votações (o guide tem enquete e versus internos; a matéria tem o Termômetro). A chave identifica qual é qual (`main`, `cap4`, `termometro` etc.).
- **Contagem**: um trigger em `votes` incrementa ou decrementa `polls_counts`. Ler o resultado vira um SELECT minúsculo e nunca um `count(*)`.

### Segurança (RLS)
- O leitor **não usa** a chave anon. Toda leitura e gravação pública passa pelo Worker, com a chave secreta guardada só como secret do Worker. Assim, rate limit e Turnstile não podem ser contornados batendo direto no Supabase.
- RLS ligado em **todas** as tabelas. As políticas para `authenticated` exigem:
  - `(auth.jwt()->>'aal') = 'aal2'`, ou seja, MFA concluído;
  - um papel em `profiles`. Colunista só mexe nos próprios rascunhos; editor publica; admin mexe em tudo.
- Os votos entram pela função `cast_vote(...)`, com `SECURITY DEFINER` e `EXECUTE` revogado de anon/authenticated. Ela valida se a enquete está aberta (`closes_at`, status), se a opção existe e se o voto é único, e devolve as contagens atualizadas.

### Limites do Free e como contornar
| Limite | Mitigação |
|---|---|
| Projeto **pausa após 7 dias sem atividade** (o cache do edge pode "esconder" o tráfego) | Cron do Worker faz um ping leve no Supabase todos os dias. |
| **Sem backup acessível** no Free | GitHub Action noturna: `pg_dump` → arquivo `.sql.gz` no R2 (bucket `poptime-backups`, guardado por 30 dias). |
| 500 MB de banco | Votos brutos de enquetes encerradas há mais de 30 dias vão para o R2 (CSV) e são apagados. Os contadores ficam. |
| 5 GB de egress | O Supabase só é lido em cache miss. O HTML e os resultados ficam em cache no edge (seção 6). |
| SMTP embutido do Auth (poucos e-mails por hora) | Contas do admin criadas por convite manual. Se precisar, SMTP via Resend (grátis). |
| Ambientes | Dois projetos Free: `poptime-prod` e `poptime-staging`. Branching é recurso pago. |

---

## 4. Front-end: como garantir "igual ao protótipo"

### 4.1 Referência visual automática (feito primeiro)
Os `.dc.html` dependem de um runtime que não veio no pacote. O plano é escrever `tools/dc-shim/`, um interpretador pequeno de `{{ }}`, `<sc-if>`, `<sc-for>` e `renderVals()` que roda os protótipos no Playwright.
- Isso gera **screenshots de referência** de cada bloco e estado: 390×844 (mobile) e 1440×900 (desktop), antes e depois de votar, quiz em cada etapa, matéria aberta, busca sem resultado, consentimento etc.
- Os testes de regressão visual (`tests/visual`) comparam a implementação com essas referências pixel a pixel (tolerância ≤ 0,5%, sem contar as fotos).
- Se o shim não reproduzir algo fielmente, peço capturas exportadas do Claude Design.

### 4.2 Port fiel
- CSS do `<helmet><style>` → `styles/base.css` + CSS Modules, mantendo nomes de classe (`.card`, `.fade`, `.slot`, `.peek`, `.lift`, `.kick`, `.H`, `.opt`, `.bar`, `.grow`, `.wcard`, `.poprow`…), keyframes (`tossF`, `tossB`, `peek`, `openA`, `closeA`, `toastin`) e valores exatos.
- Funções puras portadas literalmente e cobertas por testes unitários: `mix(hex, base, amt)`, `rgba()`, `norm()` (remove acentos) e a lógica de `poll()` para porcentagens. Em produção, o texto "votos fictícios" vira "votos".
- Constantes: os 10 presets com nome, fundo, texto e "soft"; `#0B0B0B`; `#FF21ED`; 56 px de topo; cantos de 26 px; padding do card `4/14/118`; base com 34 + 8 + 44 + 12; laterais de 300 px com espaço de 24 px e coluna central de até 480 px.

### 4.3 Comportamentos (com cuidado de performance, sem mudar o visual)
| Comportamento | Implementação |
|---|---|
| Snap do feed | `scroll-snap-type: y mandatory` + `scroll-snap-stop: always` (CSS puro). |
| Card ativo / cor do fundo | `IntersectionObserver` (limiar de 0,6) em vez de `setState` a cada evento de scroll. A cor vai para variáveis CSS no `:root` (`--bg-base`, `--bg-glow`, `--fade-a/b/c`) e a transição de 0,7 s fica no CSS. Zero re-render do React ao rolar. |
| Direção (`tossF` / `tossB`) | Listener de scroll **passivo**, que compara `scrollTop` dentro de um `requestAnimationFrame` e grava `data-dir` no contêiner. A animação usa `animation-timeline: view()`. Sem suporte (`@supports`), a troca acontece sem animação, como manda o handoff. |
| Dica "arraste pra cima" | Timer de 4 s (configurável no admin): 2 puxões de 2,2 s, depois espera 25 s; rolar reinicia a contagem. Não aparece no último card, com a matéria aberta ou antes do consentimento. Respeita `prefers-reduced-motion`. |
| Busca | Filtra a edição carregada **na hora**, sem acento e usando sinônimos do admin. Para o acervo, `/api/search` usa FTS do Postgres (`unaccent` + `portuguese`) com cache por termo normalizado. Os resultados aparecem como cards do mesmo feed. Sem resultados: sugestões vindas do admin. |
| Guide | Scroll horizontal com snap, segmentos de progresso e anúncio automático entre os capítulos. |
| Matéria | Abre por `clip-path` a partir do retângulo do card (0,5 s) e fecha pelo caminho inverso (0,32 s). Barra de 3 px e pílula com anel ("42% lido" → "Leitura concluída"). Anúncios no meio e no fim. O corpo da matéria é **pré-carregado** quando o card fica ativo. |
| Desktop | ↑ ↓ trocam de card, Esc fecha (desligável no admin). Laterais com `backdrop-filter: blur(16px)`. |
| Interações sem cadastro | Enquete, versus, quiz de 5 perguntas, ranking +1, nota de 1 a 5 do álbum, reações nos capítulos e paredão. Resposta otimista, com o servidor confirmando e devolvendo as contagens. O estado local (`localStorage`) guarda o que o aparelho já votou, como no protótipo. |
| Compartilhar | `navigator.share` quando existir. Se não, copia o link com `utm_source=share` e mostra o toast do design. |

### 4.4 Responsividade (ver decisão em aberto 6)
- Abaixo de 600 px: mobile em tela cheia.
- De 600 a 1.150 px: coluna central de 480 px sem laterais.
- 1.150 px ou mais: as três colunas do `desktop.dc`.

### 4.5 Fontes
- **Mona Sans** (OFL, self-host): woff2 variável com subset latin e latin-ext. `font-display: swap` + `size-adjust`, para que a troca de fonte não mexa no layout (CLS zero).
- **Thunder** (títulos): self-host assim que a licença e os arquivos chegarem. Até lá, usar **Barlow Condensed 600/700/800**, que é o que os protótipos renderizam hoje. Só a fonte dos títulos recebe `preload`.
- Nada de Google Fonts em produção (evita conexões extras e é mais simples para a LGPD).

---

## 5. Mídia no R2: pipeline otimizado

### Upload (Studio)
1. O editor solta o arquivo no Studio.
2. **Processamento no navegador**, num Web Worker com barra de progresso:
   - **Foto:**
     - lê o EXIF e corrige a orientação, depois descarta o EXIF (privacidade);
     - gera larguras de **480 / 720 / 1080 / 1440 px** em **AVIF** (qualidade ~50) e **WebP** (qualidade ~75) com jSquash (WASM);
     - gera um **thumbhash** (placeholder de ~25 bytes);
     - extrai a **cor dominante** com node-vibrant e calcula a cor do texto por contraste WCAG. Isso alimenta o modo de cor "automática pela foto".
   - **GIF:** convertido para **MP4 H.264 em loop, sem áudio**, + pôster AVIF. Costuma ser 10–20× menor. O ícone de "GIF" continua aparecendo no card.
   - **Vídeo:** transcodificado pela **WebCodecs (Mediabunny)** para MP4 H.264 com **até 720p, ~2,5 Mbps e `faststart`**, + pôster AVIF/WebP gerado a partir de um quadro escolhido. Navegadores sem WebCodecs enviam o original, com limite de tamanho e aviso.
   - **Áudio:** AAC 96 kbps (M4A).
3. `POST /api/painel/upload-url`, com sessão AAL2: o Worker valida tipo e tamanho e devolve **URLs pré-assinadas de PUT** (S3 API do R2) que expiram em 5 min, uma por variante.
4. O navegador envia **direto ao R2**, em paralelo, sem passar pelo Worker. O vídeo usa multipart.
5. O Studio grava o registro em `media` (variantes, dimensões, cor, thumbhash, alt, crédito).

### Chaves e cache
- Chaves endereçadas pelo conteúdo: `m/2026/12/{sha256-12}/{w}.avif`, `.../720.mp4`, `.../poster-720.avif`.
- `Cache-Control: public, max-age=31536000, immutable`. Trocar a mídia gera um hash novo, então nunca é preciso purgar o cache.
- Servido por **`media.poptime.com.br`** (domínio próprio do R2, atrás do CDN):
  - saída gratuita;
  - suporte a range requests para vídeo;
  - regra de cache "Cache Everything" + Tiered Cache, para que a maioria das requisições nem chegue ao R2.
- Bucket **privado**, sem `r2.dev`. CORS de PUT só para a origem do painel.

### Entrega no app
- Fotos com `<picture>`: AVIF, depois WebP, com `srcset` e `sizes` corretos (390 px mobile, 480 px desktop × DPR).
  - Primeiro card: `fetchpriority="high"`, sem lazy, e `<link rel="preload" as="image" imagesrcset>` no `<head>`.
  - Demais cards: `loading="lazy"` + `decoding="async"`. Enquanto a imagem não chega, o thumbhash é o fundo.
- Vídeos: `preload="none"` + pôster. **Só o card ativo toca** (muted, playsinline, loop), via IntersectionObserver. Os outros ficam pausados e descarregados.
- `width` e `height` sempre declarados (CLS zero). O `.fade` (degradê + blur + máscara) fica exatamente como no design.
- Limpeza: um cron semanal remove do R2 as mídias órfãs há mais de 7 dias.

---

## 6. Cache e performance

### Camadas
| Recurso | Onde fica o cache | Validade / invalidação |
|---|---|---|
| JS, CSS e fontes com hash | Workers Static Assets + navegador | `immutable`, 1 ano. Servidos sem invocar o Worker. |
| Mídia | CDN + navegador | `immutable`, 1 ano (seção 5). |
| HTML do feed, permalinks, editorias, sitemap | ISR do Next/OpenNext (R2 + cache regional) + **CDN** | Tags: `feed`, `content:{id}`, `settings`, `editoria:{x}`. Publicar ou editar no Studio chama `revalidateTag`, que **purga o CDN por tag** na hora. Fallback: `stale-while-revalidate`. |
| Agendados | Cron do Worker **a cada minuto** | Publica o que venceu `publish_at` e revalida as tags. |
| `/api/results?ids=` | CDN, 5 s + SWR 30 s | Contagens quase em tempo real sem pressionar o banco. |
| `/api/search?q=` | CDN, 5 min por termo normalizado | Purga com a tag `feed`. |
| Configurações do admin | Tag `settings` | Salvar no admin revalida. |

Resultado: com o cache quente, o Supabase só é consultado em gravações (votos) e em cache miss.

### Metas (falham o CI se não forem cumpridas)
- **LCP ≤ 1,8 s** (4G lento, Moto G Power), **INP ≤ 150 ms**, **CLS ≤ 0,02**, **TTFB ≤ 200 ms** com o edge quente.
- **JS inicial ≤ 90 KB gzip** no feed (Server Components + ilhas). O admin e o Studio ficam em chunks separados que o leitor nunca baixa.
- Lighthouse mobile ≥ 95 em Performance, SEO, Boas práticas e Acessibilidade (Lighthouse CI no PR).

### Técnicas obrigatórias
- Os 2 primeiros cards vêm prontos no HTML. Os seguintes são renderizados no servidor, mas recebem `content-visibility: auto` com `contain-intrinsic-size` (altura do slot), o que reduz o custo de `backdrop-filter` fora da tela sem mudar nada visualmente.
- Nenhuma lib de animação: tudo é CSS (keyframes + scroll-driven).
- Handlers de scroll e touch **passivos**; nada de leitura de layout dentro do handler.
- `<link rel="preconnect">` apenas para `media.poptime.com.br`.
- Speculation Rules (`prefetch`) nos links das laterais do desktop e em "Populares".
- Brotli e HTTP/3 ligados; Early Hints desligado (o preload já está no HTML).
- O script de anúncio só carrega depois do consentimento **e** de `requestIdleCallback`, num slot com tamanho reservado (sem CLS).

---

## 7. Admin: URL secreta + Google Authenticator

### Camadas de proteção
1. **URL secreta.** O painel vive em `/{ADMIN_PATH}`, com 24+ caracteres aleatórios guardados como secret do Worker.
   - A rota é o segmento dinâmico `(painel)/[k]`: qualquer `k` diferente do segredo responde **404 idêntico** ao 404 público, para não confirmar que algo existe ali.
   - Os nomes dos chunks de JS usam `[k]`, e não o segredo, então o caminho não vaza no bundle público.
   - **Não** aparece no `robots.txt` (listar lá revelaria o caminho), nem no sitemap, nem em links.
   - Toda resposta do painel leva `X-Robots-Tag: noindex, nofollow, noarchive` + `<meta name="robots">`, `Cache-Control: private, no-store` e `Referrer-Policy: no-referrer`.
2. **Cloudflare Access** (Zero Trust, grátis até 50 pessoas) protege `poptime.com.br/{ADMIN_PATH}*` e `/api/painel/*`.
   - Só e-mails da equipe entram, por código no e-mail ou login Google. Quem não está na lista não chega nem ao Worker.
   - O Worker valida o JWT do Access (`Cf-Access-Jwt-Assertion`), como defesa em profundidade.
3. **Senha** (Supabase Auth, cadastro público **desligado**, contas só por convite) + **Turnstile** no formulário de login.
4. **MFA TOTP obrigatório** (Supabase MFA, compatível com Google Authenticator, Authy e 1Password):
   - No primeiro login, o painel mostra o QR (`mfa.enroll`) e confirma o primeiro código.
   - Nos logins seguintes, pede o código (`mfa.challenge` + `verify`). Sem **AAL2**, o painel não abre e o RLS bloqueia as gravações.
   - Cadastrar dois fatores por pessoa (celular + reserva). A recuperação é feita por outro admin, que remove o fator no painel e registra a ação no `audit_log`.
5. **Rate limit** no login (Rate Limiting binding: 5 tentativas/min por IP) e bloqueio progressivo.
6. Sessão em cookie `HttpOnly; Secure; SameSite=Strict` (via `@supabase/ssr`), expirando após 12 h de inatividade, com proteção CSRF nas mutações (checagem de Origin + token).
7. **`audit_log`** registra publicações, mudanças de configuração, anulação de votos e mudanças de equipe.

### Papéis (seção "Autores e equipe")
| Papel | Pode |
|---|---|
| Admin (Daniel) | Publicar, Moderar, Admin |
| Editor (Luiz) | Publicar, Moderar |
| Colunista (fase 3) | Só rascunho; a publicação passa por um editor (o RLS já impõe isso) |

---

## 8. Votos e antifraude (sem cadastro)

- **ID do aparelho**: UUID anônimo num cookie first-party `pt_d` (essencial, 1 ano), espelhado no `localStorage`. O servidor guarda só `device_hash = HMAC(id, segredo)`.
- **1 voto por aparelho**: a constraint `unique` + o `cast_vote` impedem voto repetido. Pode ser desligado no admin.
- **Limite por rede**: Rate Limiting binding por IP no `/api/vote` (por exemplo, 20 votos/min). O IP é guardado como `ip_hash` com sal que **troca todo dia** (LGPD).
- **Desafio invisível**: Turnstile, só quando o admin liga ou quando o padrão é suspeito (muitos votos do mesmo IP ou ASN em pouco tempo).
- **Fechar paredão antes do resultado**: `closes_at` = resultado oficial − 1 h, aplicado no servidor.
- **Alertas automáticos**: um cron a cada 2 min procura picos (por exemplo, mais de 200 votos em 2 min vindos de poucos `ip_hash`) e cria um item em "Denúncias e alertas". A ação "Anular votos" apaga os votos daquela janela e ajusta os contadores.
- Paredão de pico: o caminho de gravação é uma RPC rápida (inserção + incremento). Se um dia passar de centenas de votos por segundo, dá para colocar um Durable Object na frente para acumular os votos. Isso não é necessário no lançamento.

---

## 9. Analytics, LGPD, SEO e anúncios

### Google Analytics 4 (via Zaraz)
- Zaraz com a ferramenta GA4 + **Consent Mode v2**: começa tudo como `denied`.
  - "Aceitar tudo" chama `zaraz.consent.set({...: true})` e libera `analytics_storage`.
  - "Só essenciais" mantém negado. Sem consentimento, nenhum cookie de medição.
- Eventos personalizados (`zaraz.track`):
  - `card_view {format, position}`, `card_swipe {dir}`;
  - `article_open`, `read_progress {25|50|75|100}`, `guide_page {n}`, `guide_complete`;
  - `vote {format}`, `quiz_complete {score}`, `rating {stars}`, `reaction`;
  - `search {q_len, results}`, `share {channel}`, `ad_impression {slot}`.
  - UTMs de compartilhamento padronizadas.
- **KPIs da Visão geral do admin** (sessões vindas das redes, conclusão de guides, votos, páginas por sessão, retenção D7, RPM):
  - um cron diário consulta a **GA4 Data API** (conta de serviço, secret do Worker) e grava num cache;
  - os votos vêm do banco;
  - o RPM fica aguardando os relatórios da UOL.
- **"Populares agora" no modo automático**: um beacon anônimo (sem cookie e sem dado pessoal, então funciona mesmo sem consentimento) conta as aberturas por conteúdo no Workers Analytics Engine. Um cron a cada 10 min calcula o top 5 das últimas 24 h e grava em `popular_cache`. O modo manual usa a lista do admin.

### LGPD
- O cartão de consentimento do design aparece antes de qualquer medição. A escolha fica guardada e pode ser revista pelo link "Privacidade".
- Página `/privacidade` com política, controlador, finalidades (votos anônimos, medição, anúncios) e contato do encarregado.
- Dados mínimos: sem cadastro de leitor, IP só como hash com sal diário e votos brutos apagados depois do arquivamento.

### SEO e Google
- **Todo conteúdo tem URL própria** (`poptime.com.br/{slug}`, como mostra o Studio). O HTML vem completo do servidor: matéria inteira no DOM, guide com todos os capítulos.
- `<title>`/SEO title (≤ 60, checado no Studio), meta description, canonical, Open Graph e Twitter card.
- **Imagem OG 1200×630 gerada na publicação** e salva no R2, no mesmo visual do card (custo zero por acesso).
- JSON-LD: `NewsArticle` / `Article` com `author` → `Person`, `Organization` + `WebSite` com `SearchAction`, `BreadcrumbList`. Quiz e enquete ficam como `Article`, sem schema inventado.
- `sitemap.xml` + **News sitemap** (últimas 48 h), `robots.txt` e `max-image-preview:large` (Google Discover).
- Search Console verificado por DNS, com sitemap enviado e IndexNow (Bing) na publicação.
- Editorias indexáveis em `/e/musica` e afins.
- Acessibilidade: os `aria-*` dos protótipos são mantidos, há foco visível e o design já respeita contraste.

### Publicidade (UOL)
- Os slots do admin viram componentes com **tamanho reservado** e liga/desliga vindo de `ad_slots`:
  - Card do feed (nativo 1080×1920, a cada N cards, com N definido no admin);
  - Entre capítulos (página inteira);
  - Meio da matéria (300×250);
  - Fim da matéria (320×100);
  - Lateral desktop.
- Até a UOL entregar as tags, os slots mostram o "Card identificado" próprio (house ad) com o mesmo visual.
- O script da UOL entra por um adaptador único, carregado só depois do consentimento e com `requestIdleCallback`.

---

## 10. Segurança geral

- **CSP estrita com nonce** (gerado no proxy/middleware do Next): `script-src 'self' 'nonce-…' 'strict-dynamic'`, `img-src 'self' media.poptime.com.br data:`, `connect-src` restrito; `frame-ancestors 'none'`.
- HSTS com preload, `X-Content-Type-Options`, `Permissions-Policy` (câmera e microfone desligados) e `Referrer-Policy: strict-origin-when-cross-origin`.
- WAF (regras gerenciadas grátis), Bot Fight Mode (bots verificados, como o Googlebot, passam), SSL Full (strict) e TLS 1.2 ou superior.
- Secrets só via `wrangler secret`:
  - `SUPABASE_SECRET_KEY`, `ADMIN_PATH`, `DEVICE_HMAC_SECRET`;
  - `R2_ACCESS_KEY_ID/SECRET`, `TURNSTILE_SECRET`, `GA4_SA_JSON`, `CF_API_TOKEN` (purga).
  - Nada sensível com prefixo `NEXT_PUBLIC_`.
- Dependências travadas, Dependabot ligado e `npm audit` no CI.

---

## 11. Qualidade e CI/CD

| Etapa | Ferramenta |
|---|---|
| Lint e tipos | ESLint, `tsc --noEmit`, tipos do Supabase gerados no CI |
| Unidade | Vitest: `mix`, contraste, `norm`, porcentagens, sinônimos, slugify, regras do checklist do Studio |
| Banco | Testes pgTAP das políticas RLS e do `cast_vote` (`supabase test db`) |
| E2E | Playwright: fluxo completo do leitor (consentimento, rolar, votar, quiz, abrir/fechar matéria, busca) e do editor (login + TOTP com segredo de teste, criar, enviar mídia, agendar, publicar e ver no feed) |
| Visual | Playwright + referências do `dc-shim` (seção 4.1), mobile e desktop |
| Performance | Lighthouse CI com os budgets da seção 6 |
| Carga | k6 no staging: 500 votos/s no paredão por 2 min e 2.000 req/s no feed com cache |
| Deploy | GitHub Actions: PR → `wrangler versions upload` (URL de prévia) + migrations no staging. Merge na `main` → `supabase db push` em produção → `opennextjs-cloudflare deploy`. Rollback em um clique com `wrangler rollback`. |
| Backup | `backup.yml` noturno: `pg_dump` → R2 |
| Monitoramento | Workers Logs + Observability, alertas de erro 5xx por e-mail, Supabase advisors (segurança e performance) checados no CI |

---

## 12. Fases de implementação

Cada fase termina com um deploy no staging e uma verificação sua antes de seguir.

| # | Fase | Entregas | Pronto quando |
|---|---|---|---|
| 0 | **Fundação** | Zona `poptime.com.br` na Cloudflare (DNS no registro.br), Workers Paid, buckets R2 (`poptime-media`, `poptime-backups`, `poptime-cache`), D1, 2 projetos Supabase, propriedade GA4, Zaraz, Turnstile, aplicativo do Access; scaffold Next + OpenNext; CI; `dc-shim` com as screenshots de referência | "Hello" no ar em staging e prod; referências visuais geradas |
| 1 | **Design system** | `tokens.css`, fontes com subset, `base.css` portado, componentes Card, Media (fade, ícone, crédito), AuthorPill, Pill, SearchBar, Toast, Consent | Diff visual dos componentes ≤ 0,5% |
| 2 | **Feed mobile** | Snap, fundo dinâmico (cor, brilho, faixas de topo e base), pílulas, busca local, consentimento, topo com logo | Rolagem 60 fps em celular intermediário; diff visual OK |
| 3 | **Blocos** | Guide, Enquete, Matéria (card), Flash, Anúncio, Versus, Quiz, Ranking, Álbum, Paredão (sem link para a Central), Radar, ainda com dados de seed | Todos os estados de cada bloco batem com a referência |
| 4 | **Matéria completa e guide** | Abertura e fechamento por `clip-path`, zoom da foto, progresso de leitura, termômetro, citação, anúncios no meio e no fim; carrossel do guide com reações | Diff visual + E2E abrir/fechar/ler |
| 5 | **Animações** | `tossF`/`tossB` com `view()` e fallback; dica "arraste pra cima" com os tempos do handoff; `prefers-reduced-motion` | Comportamento idêntico ao protótipo |
| 6 | **Desktop** | 3 colunas, laterais (busca, editorias, anúncio, populares, enquete fixada), teclado | Diff visual 1440×900 |
| 7 | **Banco e APIs** | Migrations, RLS, `cast_vote`, contadores, ratings, reactions, `/api/vote` `/results` `/react` `/rate` `/search` `/beacon`, ID do aparelho, rate limit, Turnstile | pgTAP + E2E de votos; k6 no paredão |
| 8 | **Mídia** | Pipeline no navegador (AVIF/WebP, GIF→MP4, vídeo 720p, áudio), URLs pré-assinadas, `media.poptime.com.br`, `<picture>`, vídeo só no card ativo | Foto de 12 MB vira menos de 150 KB no card; LCP dentro da meta |
| 9 | **Auth do painel** | URL secreta, Access, login com Turnstile, cadastro e verificação TOTP, papéis, `audit_log` | Teste: sem TOTP nada abre; URL errada dá 404 idêntico; nada indexável |
| 10 | **Studio** | 10 formatos, estrutura de matéria e guide, autores, mídia + crédito, opções, cor automática ou preset, editorias, palavras-chave, prévia card/completa, Publicação (SEO, slug, horários, checklist de 6 itens), rascunho automático, agendar, publicar com revalidação | Editor publica de ponta a ponta e o card aparece no feed em segundos |
| 11 | **Admin** | Visão geral (KPIs, prévia do feed, pendências), Conteúdos (filtros), Home e feed (ordem, ocultar, cor por card, modo de cor, presets, tinta, tempo da dica, regras de UX, pílulas, sugestões de busca vazia, populares, enquete fixada, anúncio a cada N, regras do feed), Enquetes e votos (abrir/encerrar, antifraude), Publicidade, Comunidade, Autores e equipe, Busca e SEO (sinônimos), Configurações (integrações). **Tudo alimentando o app de verdade.** | Cada ajuste do admin muda o app em produção |
| 12 | **SEO, analytics e anúncios** | Metadados, JSON-LD, OG na publicação, sitemaps, Search Console, eventos GA4, KPIs via Data API, populares automáticos, adaptador UOL | Rich Results Test OK; eventos aparecendo no DebugView do GA4 |
| 13 | **Endurecimento e lançamento** | CSP, headers, WAF, testes de carga, auditoria de acessibilidade, Lighthouse ≥ 95, backup testado (restore no staging), runbook | Checklist de lançamento 100% |

### Checklist de lançamento
- [ ] DNS na Cloudflare, SSL Full (strict), HSTS e redirect de `www` para o domínio raiz.
- [ ] Workers Paid ativo; `ADMIN_PATH` e todos os secrets em produção.
- [ ] Access cobrindo o painel e `/api/painel/*`; contas da equipe com **TOTP cadastrado** e fator reserva.
- [ ] `robots.txt` e sitemaps corretos; Search Console verificado; painel fora de qualquer índice.
- [ ] GA4 recebendo eventos **só depois** do consentimento.
- [ ] Lighthouse mobile ≥ 95; CWV dentro das metas no staging com dados reais.
- [ ] Backup noturno rodando e restauração testada; cron de keepalive do Supabase ativo.
- [ ] Teste de carga do paredão aprovado.
- [ ] Política de privacidade publicada.

---

## 13. Decisões

### Respondidas (08/12/2026)
| # | Tema | Decisão | Efeito no plano |
|---|---|---|---|
| 1 | Workers Paid | Contratado (US$ 5/mês) | Seção 1 mantida |
| 2 | Thunder | Seguir com Barlow Condensed até chegarem os arquivos | `--font-title` troca só a fonte, sem mexer em medidas |
| 3 | Comunidade | **Sem comentários e sem pautas do leitor** | Admin → Comunidade fica só com alertas de voto. A caixa "@leitor · selecionado" do guide só aparece se o editor preencher `highlight` |
| 4 | Páginas sem design | Seguir o visual existente; regras em **`DESIGN.md`** | `/privacidade` e 404 já feitas; página do autor segue o §4 do DESIGN.md |
| 5 | Anúncios | **Vários tipos, com cadência no admin** | Ver "Publicidade" abaixo |
| 6 | Domínio | **Sem domínio por enquanto** (`*.workers.dev`) | Ver "Sem domínio" abaixo |
| 7 | Equipe | 1 admin inicial, que convida os demais pelo painel | E-mail só em variável de ambiente (`ADMIN_BOOTSTRAP_EMAIL`), nunca no repositório. `npm run admin:bootstrap` |
| 8 | Logo | PNG atual (sem SVG) | `public/logo-poptime-branco.png` + ícones gerados |

### Publicidade (atualizado)
- Tipos de campanha: **house, imagem, GIF, vídeo e HTML** (tag de terceiros, UOL inclusive, num iframe `sandbox`, só depois de "Aceitar tudo").
- Posições: `feed`, `guide_chapter`, `article_mid`, `article_end`, `desktop_side`.
- Cadência por posição (tabela `ad_placements`): feed com "primeiro anúncio depois de N cards" + "1 a cada M"; guide com "depois do capítulo X"; ligar/desligar por posição.
- Por campanha: peso (rodízio ponderado a cada 10 min), início/fim, editorias e teto de frequência por dia.
- Impressão (≥ 50% visível por 1 s) e clique gravados em `ad_stats` via `track_ad`.

### Sem domínio (até o .com.br)
- O site roda em `poptime.<conta>.workers.dev`. Ficam para quando o domínio chegar: Zaraz (o GA4 entra pelo `gtag` só após consentimento, carregado em idle), Cloudflare Access por caminho, purga de CDN por tag e `media.poptime.com.br`.
- Enquanto isso, as mídias saem do R2 **pelo próprio Worker** (binding `MEDIA`, `Cache-Control: immutable` + Cache API).
- A URL secreta do admin + senha + TOTP + Turnstile + rate limit já protegem o painel sem o Access.

### Ainda em aberto
1. **Anúncio da lateral do desktop:** o design mostra 300×250 e o admin lista 300×600. Implementado 300×250 (igual ao design).
2. **UOL:** contato e tags dos formatos. Até lá, house ads.
3. ~~**Supabase:** organização~~ → resolvido: org gratuita **poptime**, projeto **poptimesite-sp** (`sa-east-1`, São Paulo).
4. ~~**Cloudflare:** API token~~ → resolvido. Deploy pelo GitHub Actions (`.github/workflows/deploy.yml`), com os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` no repositório.

---

## 14. Andamento

| Fase | Status |
|---|---|
| 0–1 Fundação, tokens, componentes base | ✅ Next 16 + OpenNext; build do Worker ok |
| 2–5 Feed, blocos, matéria, animações | ✅ teste visual contra o protótipo: 22 estados (mobile, votos, busca, matéria, desktop) com diferença ≤ 0,04% |
| 6 Desktop | ✅ |
| 7 Banco e API de votos | ✅ migrações aplicadas no Supabase (poptimesite-sp, São Paulo) + 34 testes de comportamento/RLS (`npm run test:db`). Auth: cadastro público desligado, senha ≥ 12, TOTP ligado |
| Infra Cloudflare | ✅ R2 `poptime-cache` e `poptime-media`, D1 `poptime-tags` (tabela de tags criada). Site: `https://poptime.ayrtondanielcontato.workers.dev` |
| 9 Auth do painel | ✅ URL secreta (`/{ADMIN_PATH}`, 404 igual ao do site para qualquer outro valor), login com Turnstile + limite por IP, convite → senha (≥ 12) → Google Authenticator obrigatório, código nos logins seguintes, "sem acesso" para quem não está na equipe, sessão em cookie HttpOnly/Strict só no caminho do painel. Testado de ponta a ponta contra o Supabase |
| 8 Mídia | ✅ Fotos: recorte no navegador na proporção de cada espaço do app (`lib/studio/slots.ts`, com tamanho recomendado e aviso de foto pequena); só o recorte sobe para o R2 (WebP, até 2 larguras), servido em `/m/…` com cache imutável. Galeria de reuso: busca pelo texto de qualquer post onde a imagem está (`search_media`), recortar de novo para outro espaço, apagar se não estiver em uso. GIF, vídeo e áudio ✅ (09/12) |
| 10 Studio | ✅ Os 10 formatos com editor próprio, prévia ao vivo com os componentes do feed (iframe `/{ADMIN_PATH}/previa`), rascunho/agendar/publicar, checklist, SEO e endereço, autores. Votações criadas ao salvar |
| 11 Admin | ✅ Todas as seções ligadas ao banco: Visão geral (votos, publicados e impressões reais; o resto aguarda o GA4), Conteúdos, Home e feed (ordem com cards fixos, ocultar, cor por card, modo de cor, experiência do app, pílulas, populares auto/manual, enquete fixada, sugestões, cadência de anúncios), Enquetes e votos (total real, encerrar/reabrir), Publicidade (espaços e campanhas com imagem recortada ou tag de terceiros, estatísticas de 30 dias), Comunidade (alertas de pico com anular votos), Autores e equipe (bio/cargo/foto, papéis, convite, remover), Busca e SEO (sinônimos), Configurações (situação real das integrações). Populares automáticos por participação (votos de 7 dias, cron de 10 min). O site público lê do banco (`CONTENT_SOURCE=db`); `npm run seed:exemplo` cria 13 conteúdos de exemplo sem imagens |
| 12 SEO e analytics | ✅ metadados, JSON-LD, sitemap, GA4 com consentimento. ⏳ Search Console (manual, quando houver domínio), KPIs via Data API, UOL |
| 13 Endurecimento | ✅ CSP + headers, axe limpo, Lighthouse ≥ 96, backup noturno com restauração testada, runbook. ⏳ teste de carga do paredão |

### Pendências e bugs conhecidos (varredura de 09/12/2026)
Varredura: todas as páginas públicas no celular e no desktop (console, overflow, imagens sem `alt`, botões sem nome, ids duplicados: nada), interações do feed (pílulas, busca, voto, quiz, matéria, voltar, Esc) e o teste ponta a ponta do painel (todas as seções, sem erro de console). Logs do Worker das últimas 24 h.

Corrigido na hora:
- Guide não seguia a cor da foto; degradê da mídia com faixa borrada reta e cantos quadrados da foto aparecendo (PR #7).
- Purga do CDN por tag falhava a cada publicação no workers.dev (só ruído no log; a invalidação já funcionava). Desligada até o domínio próprio.
- Studio: um post com endereço `privacidade`, `api` ou `m` (ou igual à URL do painel) ficaria inacessível. Agora esses endereços ganham sufixo.

Resolvido em 09/12/2026 (tarde):
1. ✅ Populares: `refresh_popular` devolve 0 quando o top 5 não muda; o cron revalida o feed quando muda.
2. ✅ Endereço antigo de post publicado responde 301 para o novo (`slug_redirects` + gatilho).
3. ✅ Link compartilhado → "Para você"/logo/busca: a home volta à ordem normal.
4. Safari: o degradê/desfoque das fotos saiu (fotos limpas). CSS guardado em `styles/fade-midia.css` (só vale sob `.blend`, ligado por "Fotos mescladas" no admin).
5. Login local com build de produção continua fechado sem `TURNSTILE_*` (proposital); use `next dev`.
6. ✅ GIF (até 10 MB), vídeo MP4/WebM (até 40 MB, pôster do 1º quadro) e áudio com capa (até 15 MB) pelo Studio; `/m` com Range.
7. ✅ GA4 `G-FB93CKMW73` no deploy (só após "Aceitar tudo"). KPIs do GA4 no painel dependem da Data API (conta de serviço), ainda não ligada.
8. ✅ Fase 13: CSP (sem nonce, por causa do ISR) + headers; anúncios HTML em `/anuncio/<id>` com CSP própria; axe sem apontamentos; Lighthouse mobile: desempenho 99, acessibilidade 100, boas práticas 96–100, SEO 100; backup noturno no R2 (`poptime-backups`, 30 dias) com restauração testada; runbook em `docs/RUNBOOK.md`.

Ajustes de interface (mesmo dia): logo centralizado no desktop; dica "arraste pra cima" passa sob o degradê do topo; clique no carrossel do PC passa de página (← → no teclado); Studio: recorte/galeria abrem centralizados e a prévia vai para a tela do guide em edição.

**Lembrete (manual, quando houver domínio .com.br):** cadastrar o **Search Console** (verificação por DNS + envio do sitemap) e seguir "Quando o domínio .com.br chegar" no runbook.

Ainda em aberto: KPIs do GA4 no painel (Data API), contato/tags da UOL, teste de carga do paredão.
