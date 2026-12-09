/**
 * Chave de um arquivo de mídia no R2, servido em /m/<chave>:
 *  - imagens:  "aaaa/mm/<uuid>-<largura>.<webp|jpg>"
 *  - GIF:      "aaaa/mm/<uuid>-anim.gif"
 *  - vídeo:    "aaaa/mm/<uuid>-video.<mp4|webm>"
 *  - áudio:    "aaaa/mm/<uuid>-audio.<mp3|m4a|ogg>"
 */
export const MEDIA_FILE_RE = /^\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-(\d{2,4}\.(webp|jpg)|anim\.gif|video\.(mp4|webm)|audio\.(mp3|m4a|ogg))$/;
export const mediaUrl = (file: string) => `/m/${file}`;

export const MEDIA_TYPES: Record<string, string> = {
  webp: 'image/webp', jpg: 'image/jpeg', gif: 'image/gif',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg',
};
