/**
 * Links colados no Studio → iframe oficial da rede (sem script de terceiros na página).
 * Usado no navegador (prévia, validação) e no servidor (render). Só aceita os formatos abaixo;
 * qualquer outro link é recusado. Os hosts dos iframes estão no frame-src da CSP (next.config.ts).
 */
export type EmbedProvider = 'youtube' | 'vimeo' | 'x' | 'instagram' | 'tiktok' | 'threads' | 'spotify' | 'applemusic';

export interface EmbedInfo {
  provider: EmbedProvider;
  name: string;
  src: string;
  /** link original (para "abrir no app") */
  href: string;
  /** largura/altura fixas (vídeo) ou altura inicial em px (posts: a rede avisa a altura certa) */
  ratio?: string;
  height?: number;
  /** largura máxima do post na rede */
  maxWidth?: number;
}

export const PROVIDER_NAME: Record<EmbedProvider, string> = {
  youtube: 'YouTube', vimeo: 'Vimeo', x: 'X (Twitter)', instagram: 'Instagram', tiktok: 'TikTok',
  threads: 'Threads', spotify: 'Spotify', applemusic: 'Apple Music',
};

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/** Id do vídeo em qualquer link do YouTube (watch, youtu.be, shorts, embed, live). */
export function youtubeId(input: string): string | null {
  const raw = input.trim();
  if (YT_ID.test(raw)) return raw;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] || null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1] || null;
  }
  return id && YT_ID.test(id) ? id : null;
}

export const youtubeEmbed = (id: string, autoplay = false) =>
  `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1&modestbranding=1${autoplay ? '&autoplay=1' : ''}`;

/** Link colado → iframe. `null` = link não reconhecido. */
export function parseEmbed(input: string): EmbedInfo | null {
  const raw = (input || '').trim();
  if (!raw || raw.length > 600) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  const href = u.toString();
  const info = (provider: EmbedProvider, src: string, o: Partial<EmbedInfo> = {}): EmbedInfo => ({ provider, name: PROVIDER_NAME[provider], src, href, ...o });

  const yt = youtubeId(raw);
  if (yt) return info('youtube', youtubeEmbed(yt), { ratio: parts[0] === 'shorts' ? '9 / 16' : '16 / 9', maxWidth: parts[0] === 'shorts' ? 360 : undefined });

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parts.find((p) => /^\d{5,12}$/.test(p));
    if (id) return info('vimeo', `https://player.vimeo.com/video/${id}?dnt=1`, { ratio: '16 / 9' });
  }

  // x.com/usuario/status/123…
  if (host === 'x.com' || host === 'twitter.com') {
    const i = parts.indexOf('status');
    const id = i >= 0 ? parts[i + 1] : '';
    if (/^\d{5,25}$/.test(id)) return info('x', `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true&theme=dark&lang=pt`, { height: 560, maxWidth: 550 });
  }

  // instagram.com/p/CODE, /reel/CODE, /tv/CODE (também com /usuario/ antes)
  if (host === 'instagram.com') {
    const i = parts.findIndex((p) => p === 'p' || p === 'reel' || p === 'reels' || p === 'tv');
    const code = i >= 0 ? parts[i + 1] : '';
    if (/^[A-Za-z0-9_-]{5,40}$/.test(code)) {
      const kind = parts[i] === 'reels' ? 'reel' : parts[i];
      return info('instagram', `https://www.instagram.com/${kind}/${code}/embed/captioned/`, { height: 720, maxWidth: 540 });
    }
  }

  // tiktok.com/@usuario/video/123… (links curtos vm.tiktok.com não dão o id: peça o link completo)
  if (host === 'tiktok.com') {
    const i = parts.indexOf('video');
    const id = i >= 0 ? parts[i + 1] : '';
    if (/^\d{8,25}$/.test(id)) return info('tiktok', `https://www.tiktok.com/embed/v2/${id}?lang=pt-BR`, { height: 740, maxWidth: 340 });
  }

  // threads.net/@usuario/post/CODE (ou threads.com)
  if (host === 'threads.net' || host === 'threads.com') {
    const i = parts.indexOf('post');
    const user = parts[0]?.startsWith('@') ? parts[0] : '';
    const code = i >= 0 ? parts[i + 1] : '';
    if (user && /^[A-Za-z0-9_-]{5,40}$/.test(code) && /^@[A-Za-z0-9._]{1,40}$/.test(user)) {
      return info('threads', `https://www.threads.net/${user}/post/${code}/embed`, { height: 620, maxWidth: 540 });
    }
  }

  // open.spotify.com/(intl-pt/)track|album|playlist|episode|show|artist/ID
  if (host === 'open.spotify.com') {
    const p = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
    if (['track', 'album', 'playlist', 'episode', 'show', 'artist'].includes(p[0]) && /^[A-Za-z0-9]{10,40}$/.test(p[1] || '')) {
      const small = p[0] === 'track' || p[0] === 'episode';
      return info('spotify', `https://open.spotify.com/embed/${p[0]}/${p[1]}?theme=0`, { height: small ? 152 : 352 });
    }
  }

  // music.apple.com/br/album/nome/123?i=456
  if (host === 'music.apple.com' && /^[a-z]{2}$/.test(parts[0] || '') && ['album', 'playlist', 'song', 'music-video'].includes(parts[1]) && parts.every((p) => /^[A-Za-z0-9._%-]+$/.test(p))) {
    const small = parts[1] === 'song' || u.searchParams.has('i');
    const q = u.searchParams.get('i');
    return info('applemusic', `https://embed.music.apple.com/${parts.join('/')}${q && /^\d+$/.test(q) ? `?i=${q}` : ''}`, { height: small ? 175 : 450 });
  }

  return null;
}

