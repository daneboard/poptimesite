/** Chave de um arquivo de mídia no R2: "aaaa/mm/<uuid>-<largura>.<ext>". Servido em /m/<chave>. */
export const MEDIA_FILE_RE = /^\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-\d{2,4}\.(webp|jpg)$/;
export const mediaUrl = (file: string) => `/m/${file}`;
