'use client';
import { useEffect, useRef, useState } from 'react';
import type { Media } from '@/lib/content/types';
import { SLOTS, ratioText, recommendedSize, type SlotKey } from '@/lib/studio/slots';
import { isPick, parseRect, pickFromGallery, type MediaPick } from '@/lib/studio/media-types';
import { atualizarMidia } from '@/app/(painel)/[slug]/midia-actions';
import { Cropper } from './Cropper';
import { exportCrop, firstFrame, loadImage, type Rect } from './crop';
import { youtubeId } from '@/lib/embed';
import { Gallery } from './Gallery';
import { usePainel } from './ctx';
import { actionFailed } from '../stale';
import { VIDEO_MAX, type VideoUpload } from '@/lib/studio/video-upload';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';
const MAX_SOURCE = 40 * 1024 * 1024;
const VIDEO = ['video/mp4', 'video/webm'];
const AUDIO = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg'];
const LIMIT = { gif: 10, video: VIDEO_MAX / 1048576, audio: 15 } as const;
const KIND_LABEL = { photo: 'Foto', gif: 'GIF', video: 'Vídeo', audio: 'Áudio' } as Record<string, string>;
const kindLabel = (m: { kind: string; youtube?: string }) => (m.youtube ? 'YouTube' : KIND_LABEL[m.kind]);

/**
 * Campo de mídia de um espaço do app: envia (com recorte obrigatório na proporção certa),
 * reaproveita da galeria, recorta de novo, edita crédito e texto alternativo.
 */
export function MediaField({ slot, value, onChange, label, compact, ratio }: {
  slot: SlotKey; value?: Media | MediaPick; onChange: (v: MediaPick | undefined) => void; label?: string; compact?: boolean;
  /** proporção imposta (ex.: carrossel com todas as fotos iguais) */
  ratio?: [number, number];
}) {
  const { k } = usePainel();
  const spec = SLOTS[slot];
  const pick = isPick(value) ? value : undefined;
  const [crop, setCrop] = useState<{ src: string; alt?: string; credit?: string; revoke?: boolean; audio?: File; isOrig?: boolean; initial?: Rect } | null>(null);
  /** recortar de novo a partir do original guardado (na posição anterior); sem original, do próprio recorte */
  const recrop = (m: { src?: string; orig?: string; rect?: string; alt?: string; credit?: string | null }) =>
    setCrop(m.orig ? { src: m.orig, isOrig: true, initial: parseRect(m.rect), alt: m.alt, credit: m.credit || '' } : { src: m.src!, alt: m.alt, credit: m.credit || '' });
  const [audio, setAudio] = useState<File | null>(null); // áudio esperando a foto da capa
  const [busy, setBusy] = useState('');
  const rich = spec.rich || [];
  const accept = [ACCEPT, rich.includes('gif') ? 'image/gif' : '', rich.includes('video') ? VIDEO.join(',') : '', rich.includes('audio') && !audio ? AUDIO.join(',') + ',.mp3,.m4a,.ogg' : ''].filter(Boolean).join(',');
  const [gallery, setGallery] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');
  const [yt, setYt] = useState<string | null>(null); // campo do link do YouTube aberto
  const [web, setWeb] = useState<string | null>(null); // campo do link de imagem da web aberto
  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (crop?.revoke) URL.revokeObjectURL(crop.src); }, [crop]);

  function openFile(f: File | undefined) {
    setError('');
    if (!f) return;
    const isAudio = f.type.startsWith('audio/') || /\.(mp3|m4a|ogg)$/i.test(f.name);
    if (isAudio) {
      if (!rich.includes('audio')) { setError('Este espaço não aceita áudio.'); return; }
      if (f.size > LIMIT.audio * 1048576) { setError(`Áudio acima de ${LIMIT.audio} MB.`); return; }
      // o áudio precisa de uma capa: a foto atual (recortada de novo) ou uma nova
      if (pick?.src && pick.kind !== 'gif' && pick.kind !== 'video') setCrop({ src: pick.src, alt: pick.alt, credit: pick.credit, audio: f });
      else setAudio(f);
      return;
    }
    if (f.type === 'image/gif' || f.type.startsWith('video/')) {
      const kind = f.type === 'image/gif' ? 'gif' : 'video';
      if (!rich.includes(kind)) { setError(kind === 'gif' ? 'Este espaço não aceita GIF.' : 'Este espaço não aceita vídeo.'); return; }
      if (kind === 'video' && !VIDEO.includes(f.type)) { setError('Vídeo em MP4 (H.264) ou WebM. MOV do iPhone: exporte como MP4.'); return; }
      if (f.size > LIMIT[kind] * 1048576) { setError(`${kind === 'gif' ? 'GIF' : 'Vídeo'} acima de ${LIMIT[kind]} MB.`); return; }
      void sendRich(f, kind);
      return;
    }
    if (!ACCEPT.split(',').includes(f.type)) { setError('Formato não aceito. Use JPG, PNG ou WebP.'); return; }
    if (f.size > MAX_SOURCE) { setError('Arquivo acima de 40 MB.'); return; }
    setCrop({ src: URL.createObjectURL(f), alt: pick?.alt, credit: pick?.credit, revoke: true, audio: audio || undefined });
    setAudio(null);
  }

  /** GIF e vídeo: o primeiro quadro vira o pôster (cor do bloco e carregamento) e o arquivo sobe inteiro. */
  async function sendRich(f: File, kind: 'gif' | 'video', creditIn?: string) {
    setBusy('Preparando…');
    let url = '';
    try {
      const fr = await firstFrame(f, kind);
      url = fr.url;
      const out = await exportCrop(fr.frame, { sx: 0, sy: 0, sw: fr.w, sh: fr.h }, spec.widths);
      setBusy(`Enviando ${(f.size / 1048576).toFixed(1)} MB…`);
      const upload = kind === 'video' ? await sendVideoParts(f) : undefined;
      const form = new FormData();
      form.set('meta', JSON.stringify({ width: out.width, height: out.height, color: out.color, thumb: out.thumb, alt: pick?.alt || '', credit: pick?.credit || creditIn || '', kind, upload }));
      for (const x of out.files) form.append(`f${x.w}`, x.blob, `f${x.w}`);
      if (kind === 'gif') form.append('main', f, 'main');
      const res = await fetch(`/${k}/api/midia`, { method: 'POST', body: form });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || (res.status === 413 ? 'Arquivo grande demais.' : 'Não foi possível enviar.'));
      onChange(data as unknown as MediaPick);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar.');
    } finally {
      if (url) URL.revokeObjectURL(url);
      setBusy('');
    }
  }

  /**
   * YouTube: o servidor busca a miniatura; aqui ela é recortada (sem as faixas pretas das
   * versões 4:3), vira as larguras do espaço e sobe como a imagem do vídeo.
   */
  async function sendYouTube(link: string) {
    setError('');
    const id = youtubeId(link);
    if (!id) { setError('Link do YouTube não reconhecido. Cole o link do vídeo (youtube.com/watch?v=…, youtu.be/…, /shorts/…).'); return; }
    setBusy('Buscando o vídeo no YouTube…');
    let url = '';
    try {
      const r = await fetch(`/${k}/api/midia/youtube?id=${id}`);
      if (!r.ok) { const j = (await r.json().catch(() => ({}))) as { error?: string }; throw new Error(j.error || 'Não foi possível buscar o vídeo.'); }
      const title = decodeURIComponent(r.headers.get('x-yt-title') || '');
      const author = decodeURIComponent(r.headers.get('x-yt-author') || '');
      url = URL.createObjectURL(await r.blob());
      const img = await loadImage(url);
      const w = img.naturalWidth, h = img.naturalHeight;
      const bars = r.headers.get('x-yt-letterbox') === '1' ? Math.round((h - (w * 9) / 16) / 2) : 0;
      const out = await exportCrop(img, { sx: 0, sy: Math.max(0, bars), sw: w, sh: h - 2 * Math.max(0, bars) }, spec.widths);
      setBusy('Enviando…');
      const form = new FormData();
      form.set('meta', JSON.stringify({
        width: out.width, height: out.height, color: out.color, thumb: out.thumb, kind: 'youtube', youtube: id,
        alt: pick?.alt || title, credit: pick?.credit || (author ? `Vídeo: ${author} / YouTube` : 'YouTube'),
      }));
      for (const x of out.files) form.append(`f${x.w}`, x.blob, `f${x.w}`);
      const res = await fetch(`/${k}/api/midia`, { method: 'POST', body: form });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Não foi possível salvar.');
      setYt(null);
      onChange(data as unknown as MediaPick);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      if (url) URL.revokeObjectURL(url);
      setBusy('');
    }
  }

  /** Imagem por link: o servidor baixa (o navegador não lê pixels de outros sites) e ela abre no recorte. */
  async function sendLink(link: string) {
    setError('');
    const u = link.trim();
    if (!/^https?:\/\//i.test(u)) { setError('Cole o endereço completo, começando com https://'); return; }
    setBusy('Baixando a imagem…');
    try {
      const r = await fetch(`/${k}/api/midia/link?u=${encodeURIComponent(u)}`);
      if (!r.ok) { const j = (await r.json().catch(() => ({}))) as { error?: string }; throw new Error(j.error || 'Não foi possível baixar a imagem.'); }
      const host = decodeURIComponent(r.headers.get('x-src-host') || '');
      const blob = await r.blob();
      const credit = pick?.credit || (host ? `Reprodução: ${host}` : '');
      setWeb(null);
      if (blob.type === 'image/gif' && rich.includes('gif')) {
        setBusy('');
        if (blob.size > LIMIT.gif * 1048576) throw new Error(`GIF acima de ${LIMIT.gif} MB.`);
        await sendRich(new File([blob], 'link.gif', { type: 'image/gif' }), 'gif', credit);
        return;
      }
      setCrop({ src: URL.createObjectURL(blob), alt: pick?.alt, credit, revoke: true, audio: audio || undefined });
      setAudio(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível baixar a imagem.');
    } finally {
      setBusy('');
    }
  }

  /** Vídeo: sobe em partes de 8 MB (com nova tentativa por parte) e mostra o progresso. */
  async function sendVideoParts(f: File): Promise<VideoUpload> {
    const api = `/${k}/api/midia/envio`;
    const start = await fetch(api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ext: f.type === 'video/webm' ? 'webm' : 'mp4', size: f.size }) });
    const s0 = (await start.json().catch(() => ({}))) as { key?: string; uploadId?: string; partSize?: number; error?: string };
    if (!start.ok || !s0.key || !s0.uploadId || !s0.partSize) throw new Error(s0.error || 'Não foi possível começar o envio.');
    const { key, uploadId, partSize } = s0;
    const total = Math.ceil(f.size / partSize);
    const parts: VideoUpload['parts'] = [];
    try {
      for (let n = 1; n <= total; n++) {
        const chunk = f.slice((n - 1) * partSize, Math.min(f.size, n * partSize));
        let last = '';
        for (let tryN = 0; tryN < 3; tryN++) {
          const r = await fetch(`${api}?key=${encodeURIComponent(key)}&upload=${encodeURIComponent(uploadId)}&part=${n}`, { method: 'PUT', body: chunk }).catch(() => null);
          const j = (await r?.json().catch(() => ({}))) as { partNumber?: number; etag?: string; error?: string } | undefined;
          if (r?.ok && j?.etag) { parts.push({ partNumber: n, etag: j.etag }); last = ''; break; }
          last = j?.error || 'Sem conexão durante o envio.';
          if (r && r.status === 400) break;
          await new Promise((ok) => setTimeout(ok, 800 * (tryN + 1)));
        }
        if (last) throw new Error(last);
        setBusy(`Enviando vídeo… ${Math.round((n / total) * 100)}%`);
      }
    } catch (e) {
      fetch(`${api}?key=${encodeURIComponent(key)}&upload=${encodeURIComponent(uploadId)}`, { method: 'DELETE' }).catch(() => {});
      throw e;
    }
    setBusy('Finalizando…');
    return { key, uploadId, parts };
  }

  const save = (patch: Partial<MediaPick>) => {
    if (!pick) return;
    const next = { ...pick, ...patch };
    onChange(next);
    return next;
  };
  const persist = (next?: MediaPick) => { if (next) atualizarMidia(k, next.$media, next.alt || '', next.credit || '').then((r) => r.error && setError(r.error), () => setError(actionFailed())); };

  const ar = ratio ? `${ratio[0]} / ${ratio[1]}` : slot === 'article' && pick?.w && pick?.h ? `${pick.w} / ${pick.h}` : spec.ratio ? `${spec.ratio[0]} / ${spec.ratio[1]}` : pick?.w && pick?.h ? `${pick.w} / ${pick.h}` : '16 / 9';
  const formats = ['JPG, PNG ou WebP', rich.includes('gif') ? `GIF (até ${LIMIT.gif} MB)` : '', rich.includes('video') ? `vídeo MP4/WebM (até ${LIMIT.video} MB)` : '', rich.includes('audio') ? 'áudio com capa' : '', rich.includes('youtube') ? 'link do YouTube' : ''].filter(Boolean).join(' · ');
  const r0 = ratio || spec.ratio;
  const hint = `${r0 ? 'Recomendado' : 'Largura ideal'}: ${recommendedSize(spec, r0)}${r0 ? ` (${ratioText(r0)})` : ''} · ${formats} · link da web`;
  const isRich = !!pick && pick.kind !== 'photo' && pick.kind !== 'archive';

  return (
    <div className={`mf${compact ? ' compact' : ''}`}>
      {label && <span className="lbl">{label}</span>}
      {pick?.src ? (
        <div className="mf-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="mf-pv">
            {pick.video
              ? <video src={pick.video} poster={pick.poster} muted loop playsInline autoPlay className="mf-img" style={{ aspectRatio: ar, background: pick.color || '#ECE9E6', objectFit: 'cover' }} />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={pick.src} alt={pick.alt || ''} className="mf-img" style={{ aspectRatio: ar, background: pick.color || '#ECE9E6' }} />}
            {isRich && <span className="mf-kind">{kindLabel(pick)}</span>}
          </div>
          <div className="mf-side">
            {pick.audio && <audio src={pick.audio} controls preload="none" style={{ width: '100%', height: 36 }} aria-label="Ouvir o áudio" />}
            <div className="hrow" style={{ gap: 6 }}>
              <button type="button" className="chip" onClick={() => fileRef.current?.click()} disabled={!!busy}>Trocar</button>
              {rich.includes('youtube') && <button type="button" className="chip" onClick={() => setYt(pick.youtube ? `https://youtu.be/${pick.youtube}` : '')} disabled={!!busy}>{pick.youtube ? 'Outro vídeo' : 'YouTube'}</button>}
              <button type="button" className="chip" onClick={() => setWeb('')} disabled={!!busy}>Link da web</button>
              {!isRich && <button type="button" className="chip" onClick={() => recrop(pick)}>Recortar de novo</button>}
              {rich.includes('audio') && !pick.video && !pick.youtube && !pick.audio && pick.kind !== 'gif' && (
                <button type="button" className="chip" onClick={() => audioRef.current?.click()} disabled={!!busy}>+ Áudio</button>
              )}
              <button type="button" className="chip" onClick={() => setGallery(true)}>Galeria</button>
              <button type="button" className="chip" onClick={() => onChange(undefined)}>Remover</button>
            </div>
            <input className="in" placeholder="Crédito (ex.: Foto: Agência)" value={pick.credit || ''} maxLength={120}
              onChange={(e) => save({ credit: e.target.value })} onBlur={() => persist(pick)} aria-label="Crédito" />
            <input className="in" placeholder="Texto alternativo (o que aparece na imagem)" value={pick.alt || ''} maxLength={300}
              onChange={(e) => save({ alt: e.target.value })} onBlur={() => persist(pick)} aria-label="Texto alternativo" />
          </div>
        </div>
      ) : (
        <div
          className={`drop${drag ? ' over' : ''}`}
          style={compact ? undefined : { aspectRatio: 'auto' }}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); openFile(e.dataTransfer.files[0]); }}
        >
          <button type="button" className="drop-main" onClick={() => fileRef.current?.click()} disabled={!!busy}>
            <b>{busy || (audio ? `Áudio “${audio.name.slice(0, 40)}” pronto: agora escolha a foto da capa` : compact ? 'Enviar mídia' : 'Arraste o arquivo aqui ou clique para enviar')}</b>
            <span className="muted">{audio ? 'A foto vira a capa do áudio no card.' : hint}</span>
          </button>
          {audio && <button type="button" className="chip" onClick={() => setAudio(null)}>Cancelar áudio</button>}
          <div className="hrow" style={{ gap: 6 }}>
            <button type="button" className="chip" onClick={() => setGallery(true)}>Escolher da galeria</button>
            <button type="button" className="chip" onClick={() => setWeb('')} disabled={!!busy}>Link da web</button>
            {rich.includes('youtube') && !audio && <button type="button" className="chip" onClick={() => setYt('')} disabled={!!busy}>Link do YouTube</button>}
          </div>
        </div>
      )}
      <input ref={fileRef} type="file" accept={audio ? ACCEPT : accept} hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={audioRef} type="file" accept={AUDIO.join(',') + ',.mp3,.m4a,.ogg'} hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
      {yt !== null && (
        <div className="mf-yt">
          <input className="in" autoFocus value={yt} onChange={(e) => setYt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (yt.trim()) void sendYouTube(yt); } }} placeholder="Cole o link: youtube.com/watch?v=… · youtu.be/… · /shorts/…" aria-label="Link do vídeo do YouTube" disabled={!!busy} />
          <button type="button" className="chip on" onClick={() => void sendYouTube(yt)} disabled={!!busy || !yt.trim()}>Usar vídeo</button>
          <button type="button" className="chip" onClick={() => { setYt(null); setError(''); }} disabled={!!busy}>Cancelar</button>
        </div>
      )}
      {web !== null && (
        <div className="mf-yt">
          <input className="in" autoFocus value={web} onChange={(e) => setWeb(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (web.trim()) void sendLink(web); } }} placeholder="Cole o link da imagem (ou da página onde ela está)" aria-label="Link da imagem na web" disabled={!!busy} inputMode="url" />
          <button type="button" className="chip on" onClick={() => void sendLink(web)} disabled={!!busy || !web.trim()}>Usar imagem</button>
          <button type="button" className="chip" onClick={() => { setWeb(null); setError(''); }} disabled={!!busy}>Cancelar</button>
        </div>
      )}
      {busy && <div className="ok" role="status">{busy}</div>}
      {error && <div className="err" role="alert">{error}</div>}
      {crop && (
        <Cropper src={crop.src} slot={slot} alt={crop.alt} credit={crop.credit} audio={crop.audio} isOrig={crop.isOrig} initial={crop.initial} ratio={ratio}
          onCancel={() => setCrop(null)} onDone={(m) => { setCrop(null); onChange(m); }} />
      )}
      {gallery && (
        <Gallery slot={slot} onClose={() => setGallery(false)}
          onUse={(g) => { setGallery(false); onChange(pickFromGallery(g)); }}
          onRecrop={(g) => { setGallery(false); recrop(g); }} />
      )}
    </div>
  );
}
