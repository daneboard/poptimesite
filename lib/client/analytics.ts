'use client';
/**
 * Google Analytics 4 com Consent Mode v2.
 * - Nada carrega antes do "Aceitar tudo" (LGPD). "Só essenciais" = sem GA.
 * - O gtag.js entra depois do consentimento e num momento ocioso (não disputa com o LCP/INP).
 * - Quando o domínio estiver na Cloudflare, dá para trocar por Zaraz sem mudar as chamadas track().
 */
type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Gtag }
}

const GA_ID = process.env.NEXT_PUBLIC_GA_ID || '';
let loaded = false;
const queue: [string, Record<string, unknown>][] = [];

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
  window.gtag('config', GA_ID, { anonymize_ip: true, send_page_view: true });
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

/** Evento personalizado. Sem consentimento vira no-op. */
export function track(event: string, params: Record<string, unknown> = {}) {
  if (!loaded) return;
  if (window.gtag) window.gtag('event', event, params);
  else queue.push([event, params]);
}
