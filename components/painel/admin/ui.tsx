'use client';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Result } from '@/lib/painel/admin-shared';

/** Interruptor com rótulo e descrição (as "regras" do admin.dc.html). */
export function Rule({ label, desc, on, onChange, disabled }: { label: string; desc?: string; on: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" className="rule" role="switch" aria-checked={on} aria-disabled={disabled || undefined}
      onClick={() => !disabled && onChange?.(!on)}>
      <span><b>{label}</b>{desc && <small>{desc}</small>}</span>
      <span className={`tg${on ? ' on' : ''}`}><i /></span>
    </button>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`tg${on ? ' on' : ''}`} onClick={() => onChange(!on)}><i /></button>;
}

export function Stepper({ value, min, max, step = 1, unit, onChange, label }: { value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void; label: string }) {
  return (
    <div className="step" role="group" aria-label={label}>
      <button type="button" className="ic" aria-label="Menos" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <span className="d" aria-live="polite">{value}{unit}</span>
      <button type="button" className="ic" aria-label="Mais" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  );
}

export const Up = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg>;
export const Down = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>;

type ToastMsg = { msg: string; bad?: boolean };
const say = (t: ToastMsg) => window.dispatchEvent(new CustomEvent<ToastMsg>('painel-toast', { detail: t }));

/** Avisos do painel (montado uma vez no Shell): sobrevive à linha que some depois da ação. */
export function Toaster() {
  const [toast, setToast] = useState<ToastMsg | null>(null);
  useEffect(() => {
    const on = (e: Event) => setToast((e as CustomEvent<ToastMsg>).detail);
    window.addEventListener('painel-toast', on);
    return () => window.removeEventListener('painel-toast', on);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.bad ? 6000 : 3200);
    return () => clearTimeout(t);
  }, [toast]);
  return toast ? <div className={`toast${toast.bad ? ' bad' : ''}`} role={toast.bad ? 'alert' : 'status'}>{toast.msg}</div> : null;
}

/**
 * Roda uma Server Action do painel, mostra o aviso e recarrega os dados da página.
 * `run(() => acao(...), 'Salvo')` → devolve true se deu certo.
 */
export function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = useCallback(async (fn: () => Promise<Result>, okMsg = 'Salvo', refresh = true) => {
    try {
      const r = await fn();
      if ('error' in r && r.error) { say({ msg: r.error, bad: true }); return false; }
      say({ msg: ('note' in r && r.note) || okMsg });
      if (refresh) start(() => router.refresh());
      return true;
    } catch {
      say({ msg: 'Sem conexão. Tente de novo.', bad: true });
      return false;
    }
  }, [router]);
  return { run, pending, toast: null };
}

/** Botão que chama uma Server Action já amarrada no servidor (`acao.bind(null, k, ...)`). */
export function ActButton({ action, children, ok, confirm: ask, className = 'btn soft', style, disabled }: {
  action: () => Promise<Result>; children: React.ReactNode; ok?: string; confirm?: string; className?: string; style?: React.CSSProperties; disabled?: boolean;
}) {
  const { run, pending, toast } = useAct();
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className={className} style={{ height: 32, fontSize: 12, ...style }} disabled={disabled || busy || pending}
        onClick={async () => { if (ask && !window.confirm(ask)) return; setBusy(true); await run(action, ok); setBusy(false); }}>
        {busy ? '…' : children}
      </button>
      {toast}
    </>
  );
}
