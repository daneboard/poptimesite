/**
 * Vídeo grande sobe em partes direto para o R2 (multipart), sem passar inteiro pela
 * memória do Worker nem esbarrar no limite de tamanho de um envio.
 */
export const VIDEO_MAX = 100 * 1024 * 1024;
/** 8 MB por parte (o R2 exige ≥ 5 MB em todas menos a última). */
export const VIDEO_PART = 8 * 1024 * 1024;
export const VIDEO_KEY_RE = /^\d{4}\/\d{2}\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-video\.(mp4|webm)$/;

export interface VideoUpload { key: string; uploadId: string; parts: { partNumber: number; etag: string }[] }
