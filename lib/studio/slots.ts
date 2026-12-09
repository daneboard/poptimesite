/**
 * Espaços de mídia do app e o recorte recomendado para cada um.
 * Proporções medidas no próprio app (390×844 e 1440×900): a foto é recortada antes do upload
 * nessa proporção, e só o recorte vai para o R2, em até duas larguras (srcset).
 */
export type SlotKey =
  | 'cover' | 'album' | 'versus' | 'quiz' | 'quizResult' | 'thumb' | 'paredao' | 'radar'
  | 'guideCover' | 'guideWide' | 'guideData' | 'guideTall' | 'article' | 'avatar'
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
}

/** youtube = link de vídeo do YouTube (miniatura no R2 + player no toque) */
export type RichKind = 'gif' | 'video' | 'audio' | 'youtube';
const GV: RichKind[] = ['gif', 'video'];
const GVY: RichKind[] = ['gif', 'video', 'youtube'];

export const SLOTS: Record<SlotKey, SlotSpec> = {
  cover: { where: 'Card no feed e abertura da matéria', ratio: [4, 5], widths: [720, 1080], rich: ['gif', 'video', 'audio', 'youtube'] },
  album: { where: 'Capa do álbum no card', ratio: [5, 7], widths: [720, 1000], rich: ['audio'] },
  versus: { where: 'Lado do versus (foto alta)', ratio: [2, 5], widths: [480], rich: GV },
  quiz: { where: 'Imagem da pergunta do quiz', ratio: [2, 1], widths: [720, 1080], rich: GVY },
  quizResult: { where: 'Imagem do resultado do quiz', ratio: [3, 2], widths: [720, 1080], rich: GV },
  thumb: { where: 'Miniatura do ranking', ratio: [1, 1], widths: [160] },
  paredao: { where: 'Participante do paredão (faixa vertical)', ratio: [1, 4], widths: [320], rich: GV },
  radar: { where: 'Indicação do radar', ratio: [1, 2], widths: [720], rich: ['gif', 'video', 'audio', 'youtube'] },
  guideCover: { where: 'Capa do guide', ratio: [2, 3], widths: [720, 960], rich: GVY },
  guideWide: { where: 'Capítulo de texto do guide', ratio: [16, 9], widths: [960], rich: GVY },
  guideData: { where: 'Capítulo de dados do guide', ratio: [2, 1], widths: [960], rich: GVY },
  guideTall: { where: 'Enquete/opinião do guide', ratio: [3, 5], widths: [720, 960], rich: GVY },
  article: { where: 'Mídia no meio da matéria', ratio: [16, 9], widths: [720, 1080], alt: [[16, 9], [4, 5], [1, 1], null], rich: ['gif', 'video', 'audio', 'youtube'] },
  avatar: { where: 'Foto do autor', ratio: [1, 1], widths: [160] },
  adFeed: { where: 'Anúncio em tela cheia (feed e entre capítulos do guide)', ratio: [9, 16], widths: [720, 1080], rich: ['gif', 'video'] },
  adMid: { where: 'Anúncio no meio da matéria', ratio: [8, 3], widths: [720], rich: ['gif', 'video'] },
  adEnd: { where: 'Anúncio no fim da matéria', ratio: [4, 1], widths: [720], rich: ['gif', 'video'] },
  adSide: { where: 'Anúncio lateral do desktop', ratio: [6, 5], widths: [600], rich: ['gif', 'video'] },
};

export const ratioText = (r: [number, number] | null) => (r ? `${r[0]}:${r[1]}` : 'livre');

/** Tamanho recomendado para o arquivo original (px), para a dica do upload. */
export function recommendedSize(s: SlotSpec, r: [number, number] | null = s.ratio): string {
  const w = s.widths[s.widths.length - 1];
  return r ? `${w}×${Math.round((w * r[1]) / r[0])} px` : `${w} px de largura`;
}
