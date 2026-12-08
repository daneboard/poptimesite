# POPTime: handoff do protótipo para implementação

Este pacote leva o protótipo do Claude Design para virar código de produção no Claude Code.

## O que tem aqui

| Arquivo | O que é |
|---|---|
| `design/app-mobile.dc.html` | **Fonte da verdade.** O app: feed vertical, todos os blocos, busca, matéria completa, animações. |
| `design/desktop.dc.html` | O mesmo app numa coluna de 480px, com as laterais (editorias + anúncio à esquerda; populares + enquete fixada à direita). |
| `design/admin.dc.html` | Esboço do painel admin (feed, cores, enquetes, publicidade, comunidade, créditos etc.). |
| `design/studio.dc.html` | Editor de conteúdo (CMS) por formato, com prévia ao vivo. |
| `design/prancheta-blocos.dc.html` | Prancheta de referência visual, calibrada pelos posts. Estilo de redes sociais: **não** é o visual do app. |
| `design/pausado/` | POP Lab ("Brinque") e Central BBB ("Reality"). Fora do escopo por enquanto. |
| `assets/logo-poptime-branco.png` | Logo branco, 458×125, com fundo transparente. |

Os `.dc.html` são **especificação, não código de produção**. Cada arquivo tem:
- um template HTML com marcações `{{ ... }}`, `<sc-if>` e `<sc-for>`;
- o CSS dentro de `<helmet><style>`;
- a lógica numa classe `Component extends DCLogic`, com estado e um `renderVals()` que devolve tudo o que o template usa.

Eles dependem de um runtime do Claude Design que não vem neste pacote. Leia-os para copiar medidas, cores, textos, animações e comportamento, e reimplemente na stack escolhida.

## Stack sugerida

- **Next.js (App Router) + TypeScript**, com o CSS dos protótipos portado para CSS Modules ou Tailwind.
- **Banco:** Supabase (Postgres + Storage para as mídias + Auth só para a equipe). O leitor não precisa de cadastro.
- **Votos:** 1 por aparelho, usando um ID anônimo em cookie/localStorage, limite de taxa por IP e captcha opcional, ligado no admin.
- **Cor automática pela foto:** extrair a cor dominante no upload (por exemplo, `node-vibrant` no servidor) e salvar no conteúdo.
- **Fontes:** Thunder (licença própria, fazer self-host) com Barlow Condensed de reserva; Mona Sans para todo o resto.

## Sistema visual

### Cores
- **Marca:** preto `#0B0B0B` e magenta `#FF21ED`. Ficam só no que é fixo (logo e topo); o magenta é usado com muita parcimônia.
- **Presets dos blocos:** a cor do texto vem do contraste.

| Preset | Fundo | Texto |
|---|---|---|
| sunset | `#FF7A45` | preto |
| sky | `#3B63F5` | branco |
| mint | `#34D399` | preto |
| lilac | `#B9A6FF` | preto |
| wine | `#6E1A36` | branco |
| sand | `#EEE2CC` | preto |
| graphite | `#24212A` | branco |
| lemon | `#E6F04D` | preto |
| coral | `#FF8FA3` | preto |
| ocean | `#0E5E6F` | branco |

- **"Soft" (fundo de opções e botões dentro do card):** `rgba(18,16,20,.10)` em blocos de texto preto; `rgba(255,255,255,.16)` em blocos de texto branco.

### Fundo (modo único, sem claro/escuro)
- **Cor base:** mistura de 30% da cor do card ativo com 70% de `#0B0B0B` (função `mix()` no código), com transição de 0,7s.
- **Brilho:** uma elipse borrada (`blur(70px)`, opacidade 0,55) na cor do card ativo.
- **Faixas de topo e base:** degradê da cor base, de 96% para 70% e depois 0%. O topo tem 62px; a base tem 118px no mobile e não existe no desktop.

### Tipografia
- **Títulos:** Thunder 800 em caixa alta, entrelinha 0,9.
- **Citações:** Thunder 700.
- **Todo o resto:** Mona Sans.
- **Chapéu (kicker):** 11px, peso 700, espaçamento .8px, caixa alta.

### Vidro
- **Cards:** borda interna `inset 0 0 0 1.5px rgba(255,255,255,.3)`.
- **Mídias:** borda interna com `.24` de opacidade.
- **Widgets laterais do desktop:** borda de 1px com `.08`; fundo `rgba(24,22,28,.62)` com blur de 16px.

### Mídia
- Nunca tem corte reto: a parte de baixo se desfaz na cor do bloco (classe `.fade`, com degradê + `backdrop-filter: blur(12px)` + máscara).
- O tipo da mídia aparece como ícone num círculo de 32px no canto superior esquerdo: vídeo, GIF, áudio, foto ou arquivo.
- O crédito fica sempre embaixo à direita, em 9px, e **só aparece se foi preenchido**.

### Autor
Pílula de vidro no canto superior direito do card, com a foto redonda (28px) e o nome. Com dois autores, as fotos ficam sobrepostas.

## Layout (mobile, 390×844 de referência)
- **Topo:** 56px, com o logo central de 26px. O feed rola por baixo do topo.
- **Card:** cada "slot" tem a altura da tela menos 56px.
  - Padding do card: 4px em cima, 14px dos lados e 118px embaixo, para deixar espaço igual ao do topo.
  - Cantos de 26px.
- **Base:**
  - pílulas de editoria com 34px de altura;
  - 8px de espaço;
  - busca clara com 44px de altura, `rgba(255,255,255,.88)` e blur;
  - 12px do fim da tela.
- **Desktop:** três colunas coladas no centro: 300px, o app com no máximo 480px, e 300px, com 24px de espaço entre elas. As setas ↑ ↓ trocam de card e o Esc fecha a matéria.

## Comportamentos importantes
1. **Feed:** `scroll-snap-type: y mandatory` com `scroll-snap-stop: always`. O card ativo é calculado por `scrollTop / (altura - 56)` e define a cor do fundo. No guide, a cor muda a cada página.
2. **Troca de card "jogada":** animação ligada à rolagem (`animation-timeline: view()`), com uma forma diferente para cada direção:
   - indo para frente (`tossF`): o card sai para cima girando para a esquerda e o próximo entra de baixo pela direita;
   - voltando (`tossB`): o card cai na direção da pessoa e o anterior desce de trás.
   - A direção vem da comparação do `scrollTop` com o anterior.
   - Nos navegadores sem `view()`, a troca acontece sem animação.
3. **Dica "arraste pra cima":** depois de 4s parado, o card dá 2 puxões para cima (`peek`, 2,2s cada) e revela o texto que fica atrás dele.
   - Depois disso, a dica só volta após 25s.
   - Rolar a tela reinicia a contagem.
   - Não aparece no último card, com a matéria aberta ou antes do aviso de privacidade (LGPD).
4. **Busca:** filtra o próprio feed por palavras-chave, ignorando acentos. Limpar a busca volta ao início. Sem resultados, mostra sugestões.
5. **Guide:** carrossel horizontal dentro do card, com segmentos de progresso, e publicidade entre os capítulos.
6. **Matéria completa:**
   - Abre com `clip-path` partindo do tamanho do card (0,5s) e fecha fazendo o caminho inverso (0,32s).
   - Botão Voltar só com ícone.
   - A foto de abertura tem um leve zoom de entrada e se desfaz no fundo da matéria.
   - Progresso de leitura: barra de 3px no topo e uma pílula "42% lido" com anel, que vira "Leitura concluída" no fim.
   - Anúncios no meio e no fim do texto.
7. **Interações sem cadastro:** enquete, versus (tocar na foto), quiz de 5 perguntas, ranking com +1, nota de 1 a 5 do álbum e reações nos capítulos. Depois do voto, mostra o resultado com barras.
8. **Privacidade (LGPD):** cartão de consentimento ("Só essenciais" / "Aceitar tudo") antes de qualquer medição.

## Modelo de dados (ponto de partida)

```
Author { id, name, avatarUrl, bio, role }
Media { id, kind: 'photo'|'gif'|'video'|'audio', url, posterUrl?, credit?: string, alt: string, dominantColor?: hex }
Content {
  id, format: 'materia'|'guide'|'flash'|'enquete'|'versus'|'quiz'|'ranking'|'album'|'paredao'|'radar',
  title, kicker, dek, slug, seoTitle, authors: Author[], cover: Media,
  colorMode: 'auto'|'preset', tone?: PresetKey,
  categories: ('alta'|'musica'|'realities'|'cinema'|'internet')[], keywords: string[],
  status: 'draft'|'scheduled'|'published'|'archived', publishAt,
  body?: Block[]            // matéria: text | media | quote | termometro | ad(auto)
  pages?: GuidePage[]       // guide: cover | text | data | poll | versus | opinion | community | ad(auto)
  options?: PollOption[]    // enquete / versus / quiz (correctIndex) / paredão / ranking
}
Vote { contentId, optionId, deviceId, createdAt }   // único por (contentId, deviceId)
FeedEdition { date, order: contentId[], hidden: contentId[], adEvery: number }
Settings { tintPercent, hintSeconds, glass, photoBlend, toss, desktopKeys, pills: {label, visible}[],
           noResultSuggestions: string[], popularMode: 'auto'|'manual', pinnedPollId }
```

## Ordem sugerida de implementação
1. Tokens de design, fontes e os componentes base: Card, Media (com fade, ícone de tipo e crédito), AuthorPill, Pill, SearchBar.
2. O feed mobile com snap, fundo dinâmico, faixas de degradê e busca.
3. Os blocos, um por um, na ordem do protótipo: guide, enquete, matéria, flash, anúncio, versus, quiz, ranking, álbum, paredão, radar.
4. A matéria completa, com as animações e o progresso de leitura.
5. As animações de troca de card e a dica de arrastar.
6. O layout desktop com as laterais.
7. O banco (Supabase) e a API de votos.
8. O Studio e o Admin.

## Prompt sugerido para colar no Claude Code

> Leia `HANDOFF.md` e os arquivos em `design/`. O `design/app-mobile.dc.html` é a fonte da verdade do visual e do comportamento: são protótipos do Claude Design, não código para copiar como está. Crie um app Next.js (App Router, TypeScript) que reproduza fielmente o app mobile e o desktop, seguindo a "Ordem sugerida de implementação". Comece pelos itens 1 e 2, rode o app e me mostre antes de seguir. Use exatamente as cores, medidas, textos e animações dos protótipos. Os textos entre [colchetes] são para preencher depois.

## Pendências conhecidas
- Licença e arquivos da fonte Thunder.
- Extração da cor dominante das fotos: no protótipo, ela é simulada com os presets.
- Os ajustes do admin (tinta do fundo, tempo da dica, créditos, pílulas) ainda não alimentam o app: no protótipo, cada tela tem o próprio estado.
- Integração de anúncios com a UOL: os formatos estão listados no admin, na seção Publicidade.
- POP Lab e Central BBB: pausados.
