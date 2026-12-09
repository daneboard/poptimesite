'use client';

import { useActionState, useEffect, useState } from 'react';
import { Turnstile } from './Turnstile';

type State = { error?: string; email?: string } | undefined;
type Action = (prev: State, f: FormData) => Promise<State>;

function Err({ state }: { state: State }) {
  return state?.error ? <p className="err" role="alert" style={{ margin: 0 }}>{state.error}</p> : null;
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" className="btn ink" disabled={pending} style={{ height: 46, borderRadius: 23, width: '100%' }}>
      {pending ? 'Aguarde…' : children}
    </button>
  );
}

export function LoginForm({ action, siteKey }: { action: Action; siteKey: string }) {
  const [state, run, pending] = useActionState(action, undefined);
  const [resets, setResets] = useState(0);
  useEffect(() => { if (state?.error) setResets((n) => n + 1); }, [state]);
  return (
    <form action={run} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <label className="field">E-mail
        <input className="input" type="email" name="email" autoComplete="username" required defaultValue={state?.email} key={state?.email} />
      </label>
      <label className="field">Senha
        <input className="input" type="password" name="password" autoComplete="current-password" required />
      </label>
      {siteKey ? <Turnstile siteKey={siteKey} resetKey={resets} /> : null}
      <Err state={state} />
      <Submit pending={pending}>Entrar</Submit>
    </form>
  );
}

function CodeInput() {
  return (
    <label className="field">Código de 6 números
      <input className="input code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus />
    </label>
  );
}

export function CodeForm({ action }: { action: Action }) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <CodeInput />
      <Err state={state} />
      <Submit pending={pending}>Confirmar</Submit>
    </form>
  );
}

export function EnrollForm({ action, factorId, qr, secret }: { action: Action; factorId: string; qr: string; secret: string }) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <ol className="muted" style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.5 }}>
        <li>Abra o <b style={{ color: '#121014' }}>Google Authenticator</b> (ou Authy, 1Password) e toque em <b style={{ color: '#121014' }}>+</b>.</li>
        <li>Escaneie o QR abaixo.</li>
        <li>Digite o código que aparecer no app.</li>
      </ol>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt="QR para cadastrar o POPTime no app autenticador" width={200} height={200} style={{ alignSelf: 'center', borderRadius: 14, background: '#FFFFFF' }} />
      <details className="muted" style={{ fontSize: 13 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Não consigo escanear</summary>
        <p style={{ margin: '8px 0 0' }}>No app, escolha “inserir chave” e digite:</p>
        <code style={{ display: 'block', marginTop: 6, padding: '8px 10px', background: '#ECE9E6', borderRadius: 10, color: '#121014', fontSize: 13, wordBreak: 'break-all' }}>{secret}</code>
      </details>
      <input type="hidden" name="factor" value={factorId} />
      <CodeInput />
      <Err state={state} />
      <Submit pending={pending}>Ativar e entrar</Submit>
    </form>
  );
}

/**
 * Convite. Dois formatos de link:
 *  - e-mail padrão do Supabase: a sessão chega no fragmento (#access_token=…&refresh_token=…);
 *  - template próprio (com SMTP próprio): ?token_hash=…, validado só no envio do formulário.
 */
export function PasswordForm({ action, token }: { action: Action; token: string }) {
  const [state, run, pending] = useActionState(action, undefined);
  const [hash, setHash] = useState<{ at: string; rt: string; error: string }>({ at: '', rt: '', error: '' });
  useEffect(() => {
    if (!location.hash) return;
    const h = new URLSearchParams(location.hash.slice(1));
    setHash({
      at: h.get('access_token') || '',
      rt: h.get('refresh_token') || '',
      error: h.get('error_code') === 'otp_expired' || h.get('error') ? 'Este convite expirou ou já foi usado. Peça um novo convite a um admin.' : '',
    });
    history.replaceState(null, '', location.pathname + location.search); // tira os tokens da barra de endereço
  }, []);
  return (
    <form action={run} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="at" value={hash.at} />
      <input type="hidden" name="rt" value={hash.rt} />
      {hash.error && !state ? <p className="err" role="alert" style={{ margin: 0 }}>{hash.error}</p> : null}
      <label className="field">Nova senha
        <input className="input" type="password" name="password" autoComplete="new-password" minLength={12} required autoFocus />
      </label>
      <label className="field">Repita a senha
        <input className="input" type="password" name="password2" autoComplete="new-password" minLength={12} required />
      </label>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>Mínimo de 12 caracteres. Uma frase funciona bem.</p>
      <Err state={state} />
      <Submit pending={pending}>Salvar senha</Submit>
    </form>
  );
}
