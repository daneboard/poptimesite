'use client';
import '@videojs/react/video/skin.css';
import { I18nProvider } from '@videojs/react/i18n';
import { YouTubeVideo } from '@videojs/react/media/youtube-video';
import { VideoPlayer, VideoSkin } from '@videojs/react/video';

/** YouTube com os controles do Video.js (skin padrão); o vídeo vem do youtube-nocookie. */
export function YouTubePlayer({ id, label, poster }: { id: string; label: string; poster?: string }) {
  return (
    <I18nProvider locale="pt-BR">
      <VideoPlayer poster={poster}>
        <VideoSkin className="vjs-skin">
          <YouTubeVideo
            source={{ src: `https://www.youtube-nocookie.com/embed/${id}`, engine: { youtube: { rel: 0, iv_load_policy: 3 } } }}
            autoplay
            playsInline
            aria-label={label || 'Vídeo do YouTube'}
          />
        </VideoSkin>
      </VideoPlayer>
    </I18nProvider>
  );
}
