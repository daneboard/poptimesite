# POPTime — Design system

Referência única para qualquer tela do POPTime. A **fonte da verdade** continua sendo
`poptime-handoff/design/app-mobile.dc.html` (e `desktop.dc.html`): o app é um port literal deles e
o teste visual (`npm run visual`) garante isso pixel a pixel. Este documento existe para
(1) achar rápido o token/classe certo e (2) desenhar telas que **não têm protótipo** sem inventar
um visual novo.

> Regra de ouro: se o protótipo tem, copie o protótipo. Se não tem, monte com as peças abaixo.
> Nunca crie cor, raio, sombra ou fonte nova.

---

## 1. Tokens

### Cores fixas
| Token | Valor | Uso |
|---|---|---|
| `BASE` | `#0B0B0B` | fundo de tudo, theme-color |
| `BRAND` | `#FF21ED` | magenta da marca — **só** em logo/topo e destaques raros (ex.: anel de progresso). Nunca em fundo de card |
| `INK` | `#121014` | texto escuro sobre cards claros |
| branco | `#FFFFFF` | texto sobre cards escuros e sobre o fundo |
| vidro escuro | `rgba(11,11,11,.42–.45)` + `blur(8–10px)` | badge, play, pílula de autor |
| widget desktop | `rgba(24,22,28,.62)` + `blur(16px)` | `.wcard` |

Constantes em `lib/color.ts` (`BASE`, `BRAND`, `INK`, `PRESETS`).

### Tons dos blocos (presets)
`sunset #FF7A45` · `sky #3B63F5` · `mint #34D399` · `lilac #B9A6FF` · `wine #6E1A36` ·
`sand #EEE2CC` · `graphite #24212A` · `lemon #E6F04D` · `coral #FF8FA3` · `ocean #0E5E6F`.

- Texto do tom (`fg`) vem do contraste WCAG: `INK` ou branco (`toneFromColor`).
- `soft` (fundo de opção/botão dentro do card): `rgba(18,16,20,.10)` em tom claro,
  `rgba(255,255,255,.16)` em tom escuro.
- `sel` (opção escolhida): `.18` / `.28` (`selected()`).
- Cor automática da foto = cor dominante → `toneFromColor`. Mesmo resultado visual de um preset.

Num card, os tons chegam como variáveis CSS (`toneStyle()` em `components/blocks/tone.ts`):
`--tone`, `--fg`, `--soft`, `--sel`, `--sel2`. Componentes cliente leem essas variáveis em vez de
receber o tom por prop.

### Fundo do palco
`stageColors(tone, tintPct)`: base = `mix(tom, BASE, tint)` (padrão 30%), brilho `.glow`
(elipse, `blur(70px)`, opacidade .55) na cor do tom, faixas de topo (62px) e base (118px, só mobile)
em degradê 96% → 70% → 0%. Transição de .7s. Telas sem card ativo usam o tom `graphite`.

### Tipografia
| Papel | Fonte | Detalhe |
|---|---|---|
| Título (`.H`) | Thunder 800 → reserva **Barlow Condensed 800** (`--font-title`) | caixa alta, entrelinha .9 |
| Citação | Thunder 700 | |
| Todo o resto | Mona Sans (`--font-mona`) | 400–800 |
| Chapéu (`.kick`) | Mona Sans 700 | 11px, `letter-spacing:.8px`, caixa alta |
| Corpo de matéria (`.p`) | Mona Sans | 17px, entrelinha 1.65, opacidade .92 |

Tamanhos de título usados: 50 (abertura de matéria/página), 40–44 (card), 30 (seção), 22–26 (item).

### Raios
26 (card) · 20 (mídia `.round`, `.wcard`) · 23 (`.btn`, metade da altura) · 18 (`.pill`, autor) ·
16 (`.rank-row`) · 14 (`.opt`, `.bar`, `.poprow`) · círculos = metade do lado.

### Alturas
`.btn` 46 · `.opt`/`.bar` 46 · `.pill` 34 · `.rx` 34 · autor 36 · busca 44 · topo 56 ·
badge 32 · play 56 · avatar 28.

### Vidro (bordas internas)
Card `inset 0 0 0 1.5px rgba(255,255,255,.3)` · mídia `.24` · badge `1px .25` · widget `1px .08`.
Sempre via `::after` com `pointer-events:none`.

### Movimento
- Troca de card “jogada” (`tossF`/`tossB`, `animation-timeline: view()`), sem fallback animado.
- Dica `peek` (2 × 2,2s) após `hintSeconds` parado; volta só após 25s.
- Matéria: abre com `clip-path` em .5s, fecha em .32s.
- Fundo: .7s. Opacidades de UI: .3s.
- `prefers-reduced-motion: reduce` desliga toss, peek e zoom.

---

## 2. Peças (classes em `styles/base.css`)

| Classe | O que é |
|---|---|
| `.pt` | raiz; reseta fontes de `button/a/input` com especificidade zero (`:where`) |
| `.stage` | tela cheia 100dvh, `--feedh` = altura do slot |
| `.glow` | brilho de fundo |
| `.slot` / `.lift` / `.card` | slot do feed, camada animada, card de 26px |
| `.media` (+`.round`, `.fade`) | mídia com borda de vidro; `.fade` desfaz a base na cor do bloco |
| `.badge`, `.play`, `.credit` | ícone de tipo, botão play, crédito 9px (só se preenchido) |
| `.author`, `.av` | pílula de autor, avatar |
| `.kick`, `.H`, `.p` | chapéu, título, parágrafo |
| `.btn` | botão principal (fundo `--fg`, texto `--tone`) ou secundário (fundo `--soft`) |
| `.pill` | pílula de vidro (editorias, ações rápidas) |
| `.opt`, `.bar` | opção de voto e barra de resultado |
| `.seg` | segmento de progresso (guide) |
| `.rank-row`, `.pick`, `.rx`, `.dot` | ranking, escolha de quiz/versus, reação, marcador |
| `.wcard`, `.sidepill`, `.poprow` | widgets das laterais desktop |
| `.m-only` / `.d-only` | visibilidade por breakpoint |

Componentes React equivalentes: `MediaBox`, `AuthorPill`, `Avatar`, `PlayIcon`
(`components/base/Media.tsx`), `PollOptions` (variantes `card`/`termo`/`fixa`), `Reactions`,
`AdSlot`, `Slot`.

---

## 3. Layout

| Faixa | Layout |
|---|---|
| `< 600px` | mobile: topo 56px, slots de `100dvh - 56px`, padding do card 4/14/118, base com pílulas + busca |
| `600–1149px` | mesma coisa numa coluna de 480px centralizada |
| `≥ 1150px` | três colunas 300 · 480 · 300 com gap 24; sem faixa de base; ↑ ↓ Esc |

---

## 4. Telas sem protótipo

Vale para privacidade, termos, 404, autor, arquivo, erro e qualquer página nova do site público.

1. **Fundo:** `.pt.stage` com `#1d1b20` (graphite misturado ao `BASE`) + `.glow` graphite fixo.
   Se a tela tem um conteúdo dono (ex.: autor, item do arquivo), use o tom dele via `stageColors`.
2. **Topo:** 56px, logo branco de 26px centralizado, link para `/`.
3. **Coluna:** `max-width: 640px` (texto) ou 480px (listas de cards), padding lateral 20px,
   `gap: 16px`.
4. **Hierarquia:** `.kick` (opacidade .75) → `.H` 50px → `.p` → seções com `.H` 30px.
5. **Listas de conteúdo:** reaproveite `.poprow` (thumb + título) ou o próprio card do feed
   numa coluna de 480px. Nada de grids de miniaturas estilo portal.
6. **Ações:** `.btn` branco (`#FFF` / `INK`) para a principal, `.pill` para secundárias.
7. **Vazios e erros:** mesmo padrão do “sem resultados” da busca: título curto em `.H`, uma frase,
   sugestões em `.pill`.
8. **Admin/Studio:** seguem `admin.dc.html` / `studio.dc.html`. Onde faltar tela, use a mesma
   grade do admin (lista à esquerda, edição à direita, prévia do card ao vivo) e as mesmas peças.

---

## 5. Acessibilidade e performance (obrigatório)

- Contraste do texto vem sempre de `toneFromColor` (≥ 4.5:1 com `INK` ou branco).
- Todo botão só-ícone tem `aria-label`. Mídia tem `alt`; decorativa tem `alt=""`/`aria-hidden`.
- Foco visível: `:focus-visible { outline: 2px solid #fff; outline-offset: 2px }` (não existe no
  protótipo porque ele não trata teclado; é a única adição visual fora dele).
- Imagens: `<picture>` AVIF → WebP → fallback, `width/height` explícitos, só a primeira com
  `fetchpriority="high"`; o resto `loading="lazy"`.
- Vídeo: mudo, só toca com ≥ 60% visível, `preload="none"` + poster.
- Slots fora da tela: `content-visibility: auto`.
- Nada de fonte, ícone ou script de terceiros no caminho crítico. GA só após “Aceitar tudo”.

---

## 6. Desvios conhecidos do protótipo

Ficam registrados aqui; qualquer outro desvio é bug.

| Onde | Desvio | Por quê |
|---|---|---|
| Aviso de privacidade | “LGPD” é link sublinhado para `/privacidade` | exigência legal de política acessível |
| Teclado | anel de foco `:focus-visible` | acessibilidade |
| Busca | botão “×” nativo do Chromium escondido (fica só o do design) | evitava dois botões de limpar |
| Fonte de título | Barlow Condensed até chegarem os arquivos da Thunder | licença pendente |
| Comunidade (guide) | caixa “@leitor · selecionado” só aparece se o editor preencher | não há comentários |
| Paredão | sem link para a Central BBB | aba pausada |
