'use client';
/**
 * Google Analytics 4 com Consent Mode v2.
 * - Nada carrega antes do "Aceitar tudo" (LGPD). "Só essenciais" = sem GA.
 * - O gtag.js entra depois do consentimento e num momento ocioso (não disputa com o LCP/INP).
 * - Quando o domínio estiver na Cloudflare, dá para trocar por Zaraz sem mudar as chamadas track().
 * - Pageview = conteúdo visto (cada card é uma página, como num site de notícias): o page_view
 *   automático do carregamento fica desligado e quem manda é trackPageView() (lib/client/views.ts).
 * - Antes de o leitor decidir o aviso de privacidade, os eventos esperam na fila; "Aceitar tudo"
 *   envia, "Só essenciais" descarta.
 */
type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Gtag }
}

const GA_ID = process.env.NEXT_PUBLIC_GA_ID || '';
let loaded = false;
let denied = false;
const queue: [string, Record<string, unknown>][] = [];
const QUEUE_MAX = 100;

export function enableAnalytics() {
  if (loaded || !GA_ID || typeof window === 'undefined') return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.gtag = function gtag() { window.dataLayer!.push(arguments); };
  window.gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted',
  });
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true, send_page_view: false });
  const go = () => {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
    queue.splice(0).forEach(([e, p]) => window.gtag!('event', e, p));
  };
  const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (ric) ric(go, { timeout: 4000 }); else setTimeout(go, 1500);
}

/** "Só essenciais": nada vai para o GA e a fila de espera é descartada. */
export function denyAnalytics() {
  denied = true;
  if (!loaded) queue.length = 0;
}

/** Evento personalizado. Recusado: no-op; ainda sem decisão: espera na fila. */
export function track(event: string, params: Record<string, unknown> = {}) {
  if (denied && !loaded) return;
  if (loaded && window.gtag && !queue.length) { window.gtag('event', event, params); return; }
  if (queue.length < QUEUE_MAX) queue.push([event, params]);
}

/** Pageview de um conteúdo (endereço e título dele, não o da home). */
export function trackPageView(p: { id: string; slug: string; title: string; format: string; position?: number; list?: string }) {
  if (typeof window === 'undefined') return;
  track('page_view', {
    page_location: window.location.origin + '/' + p.slug,
    page_path: '/' + p.slug,
    page_title: p.title,
    content_id: p.id,
    content_format: p.format,
    ...(p.position ? { feed_position: p.position } : {}),
    ...(p.list ? { feed_list: p.list } : {}),
  });
}
