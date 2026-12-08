import 'server-only';
import { env } from '@/lib/env';

const enc = new TextEncoder();
let keyP: Promise<CryptoKey> | null = null;

function key() {
  if (!keyP) keyP = crypto.subtle.importKey('raw', enc.encode(env.deviceSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return keyP;
}

export async function hmac(value: string): Promise<string> {
  const sig = await crypto.subtle.sign('HMAC', await key(), enc.encode(value));
  return Array.from(new Uint8Array(sig).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** IP com sal que muda todo dia (LGPD: não dá para rastrear a pessoa no tempo). */
export async function ipHash(ip: string | null): Promise<string | null> {
  if (!ip) return null;
  const day = new Date().toISOString().slice(0, 10);
  return hmac('ip:' + day + ':' + ip);
}

export const DEVICE_COOKIE = 'pt_d';
export function newDeviceId() { return crypto.randomUUID(); }
export function isUuid(v: string | undefined): v is string {
  return !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
