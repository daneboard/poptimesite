'use client';

import { useEffect, useRef } from 'react';

type TS = { render(el: HTMLElement, o: Record<string, unknown>): string; reset(id?: string): void; remove(id: string): void };
declare global { interface Window { turnstile?: TS } }

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Widget do Turnstile (explícito). Coloca o campo `cf-turnstile-response` dentro do formulário. */
export function Turnstile({ siteKey, resetKey }: { siteKey: string; resetKey: number }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const mount = () => {
      if (!alive || !box.current || !window.turnstile || id.current) return;
      id.current = window.turnstile.render(box.current, { sitekey: siteKey, theme: 'light', language: 'pt-br', size: 'flexible' });
    };
    if (window.turnstile) mount();
    else {
      let s = document.querySelector<HTMLScriptElement>('script[data-turnstile]');
      if (!s) {
        s = document.createElement('script');
        s.src = SRC;
        s.async = true;
        s.dataset.turnstile = '1';
        document.head.appendChild(s);
      }
      s.addEventListener('load', mount);
    }
    return () => {
      alive = false;
      if (id.current) window.turnstile?.remove(id.current);
      id.current = null;
    };
  }, [siteKey]);

  // o token vale uma vez: depois de um erro, pede outro
  useEffect(() => {
    if (resetKey && id.current) window.turnstile?.reset(id.current);
  }, [resetKey]);

  return <div ref={box} style={{ minHeight: 65 }} />;
}
