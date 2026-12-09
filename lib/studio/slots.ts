/**
 * Espaços de mídia do app e o recorte recomendado para cada um.
 * Proporções medidas no próprio app (390×844 e 1440×960): a foto é recortada antes do upload
 * nessa proporção, e só o recorte vai para o R2, em até duas larguras (srcset).
 */
export type SlotKey =
  | 'cover' | 'album' | 'versus' | 'quiz' | 'quizResult' | 'thumb' | 'paredao' | 'radar'
  | 'guideCover' | 'guideWide' | 'guideData' | 'guideTall' | 'article' | 'carousel' | 'avatar'
  | 'adFeed' | 'adMid' | 'adEnd' | 'adSide';

export interface SlotSpec {
  /** onde aparece (texto para a equipe) */
  where: string;
  /** largura:altura; null = livre (mantém a proporção da foto) */
  ratio: [number, number] | null;
  /** larguras geradas (px). A maior é a recomendada. */
  widths: number[];
  /** proporções alternativas oferecidas no recorte (só onde faz sentido) */
  alt?: ([number, number] | null)[];
  /** além de foto: GIF, vídeo e/ou áudio (com capa) */
  rich?: RichKind[];
  /**
   * Proporção (largura ÷ altura) da área que aparece de fato num celular comum (390×844) e num
   * computador na altura máxima do app (960px; acima disso o app não estica). Os cards esticam a
   * mídia para preencher a tela e cortam as bordas (centralizado); o recorte mostra essas duas
   * áreas, que são o que aparece em qualquer tela do tipo (telas mais baixas mostram um pouco mais). Sem `view` = aparece inteira, como recortada.
   */
  view?: { mobile: number | null; desktop: number | null };
}

/** youtube = link de vídeo do YouTube (miniatura no R2 + player no toque) */
export type RichKind = 'gif' | 'video' | 'audio' | 'youtube';
const GV: RichKind[] = ['gif', 'video'];
const GVY: RichKind[] = ['gif', 'video', 'youtube'];

export const SLOTS: Record<SlotKey, SlotSpec> = {
  cover: { where: 'Card no feed e abertura da matéria', ratio: [4, 5], widths: [720, 1080, 1440], rich: ['gif', 'video', 'audio', 'youtube'], view: { mobile: 0.86, desktop: 0.73 } },
  album: { where: 'Capa do álbum no card', ratio: [5, 7], widths: [720, 1000], rich: ['audio'], view: { mobile: 0.71, desktop: 0.63 } },
  versus: { where: 'Lado do versus (foto alta)', ratio: [2, 5], widths: [480], rich: GV, view: { mobile: 0.38, desktop: 0.32 } },
  quiz: { where: 'Imagem da pergunta do quiz', ratio: [2, 1], widths: [720, 1080], rich: GVY, view: { mobile: 2.13, desktop: 2.66 } },
  quizResult: { where: 'Imagem do resultado do quiz', ratio: [3, 2], widths: [720, 1080], rich: GV, view: { mobile: 1.51, desktop: 1.88 } },
  thumb: { where: 'Miniatura do ranking', ratio: [1, 1], widths: [160] },
  paredao: { where: 'Participante do paredão (faixa vertical)', ratio: [1, 4], widths: [320], rich: GV, view: { mobile: 0.27, desktop: 0.21 } },
  radar: { where: 'Indicação do radar', ratio: [1, 2], widths: [720], rich: ['gif', 'video', 'audio', 'youtube'], view: { mobile: 0.53, desktop: 0.45 } },
  guideCover: { where: 'Capa do guide', ratio: [2, 3], widths: [720, 960], rich: GVY, view: { mobile: 0.75, desktop: 0.62 } },
  guideWide: { where: 'Capítulo de texto do guide', ratio: [16, 9], widths: [960], rich: GVY, view: { mobile: 1.54, desktop: 1.95 } },
  guideData: { where: 'Capítulo de dados do guide', ratio: [2, 1], widths: [960], rich: GVY, view: { mobile: 1.78, desktop: 2.25 } },
  guideTall: { where: 'Enquete/opinião do guide', ratio: [3, 5], widths: [720, 960], rich: GVY, view: { mobile: 0.58, desktop: 0.54 } },
  article: { where: 'Mídia no meio da matéria (aparece inteira, do jeito que for recortada)', ratio: [16, 9], widths: [720, 1080], alt: [[16, 9], [3, 2], [4, 5], [1, 1], [9, 16], null], rich: ['gif', 'video', 'audio', 'youtube'] },
  carousel: { where: 'Foto do carrossel da matéria (aparece inteira)', ratio: [4, 5], widths: [720, 1080], rich: ['gif'] },
  avatar: { where: 'Foto do autor', ratio: [1, 1], widths: [160] },
  adFeed: { where: 'Anúncio em tela cheia (feed e entre capítulos do guide)', ratio: [9, 16], widths: [720, 1080], rich: ['gif', 'video'], view: { mobile: 0.55, desktop: 0.52 } },
  adMid: { where: 'Anúncio no meio da matéria', ratio: [8, 3], widths: [720], rich: ['gif', 'video'], view: { mobile: 2.69, desktop: 3.38 } },
  adEnd: { where: 'Anúncio no fim da matéria', ratio: [4, 1], widths: [720], rich: ['gif', 'video'], view: { mobile: 3.89, desktop: 4.89 } },
  adSide: { where: 'Anúncio lateral do desktop', ratio: [6, 5], widths: [600], rich: ['gif', 'video'], view: { mobile: null, desktop: 1.12 } },
};

export const ratioText = (r: [number, number] | null) => (r ? `${r[0]}:${r[1]}` : 'livre');

/** Tamanho recomendado para o arquivo original (px), para a dica do upload. */
export function recommendedSize(s: SlotSpec, r: [number, number] | null = s.ratio): string {
  const w = s.widths[s.widths.length - 1];
  return r ? `${w}×${Math.round((w * r[1]) / r[0])} px` : `${w} px de largura`;
}
