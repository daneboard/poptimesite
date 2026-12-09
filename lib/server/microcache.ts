import 'server-only';

/**
 * Cache curtíssimo na memória do Worker, com pedidos iguais em andamento compartilhados.
 * No workers.dev não há CDN na frente do Worker (o `s-maxage` não vale), então isto segura
 * o pico: cada instância consulta o banco no máximo uma vez a cada `ttl` por chave.
 */
const store = new Map<string, { at: number; value?: unknown; pending?: Promise<unknown> }>();
const MAX = 500;

export async function micro<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit?.pending) return hit.pending as Promise<T>;
  if (hit && now - hit.at < ttlMs && hit.value !== undefined) return hit.value as T;
  const pending = load().then(
    (value) => { store.set(key, { at: Date.now(), value }); return value; },
    (e) => { store.delete(key); throw e; },
  );
  store.set(key, { at: now, value: hit?.value, pending });
  if (store.size > MAX) for (const k of [...store.keys()].slice(0, store.size - MAX)) store.delete(k);
  return pending;
}

/**
 * Igual a `micro`, mas por item: busca de uma vez só as chaves que faltam (ou que já estão sendo
 * buscadas por outro pedido, reaproveitando), e guarda cada uma separada. Serve quando cada
 * visitante pede um conjunto diferente (ex.: só as votações em que votou).
 */
export async function microMany<T>(prefix: string, keys: string[], ttlMs: number, load: (missing: string[]) => Promise<Record<string, T>>): Promise<Record<string, T>> {
  const now = Date.now();
  const out: Record<string, T> = {};
  const waits: Promise<void>[] = [];
  const missing: string[] = [];
  for (const k of keys) {
    const hit = store.get(prefix + k);
    if (hit && now - hit.at < ttlMs && hit.value !== undefined && !hit.pending) out[k] = hit.value as T;
    else if (hit?.pending) waits.push((hit.pending as Promise<Record<string, T>>).then((r) => { if (r[k] !== undefined) out[k] = r[k]; }));
    else missing.push(k);
  }
  if (missing.length) {
    const pending = load(missing);
    for (const k of missing) store.set(prefix + k, { at: now, value: store.get(prefix + k)?.value, pending });
    try {
      const r = await pending;
      const at = Date.now();
      for (const k of missing) {
        if (r[k] !== undefined) { out[k] = r[k]; store.set(prefix + k, { at, value: r[k] }); } else store.delete(prefix + k);
      }
    } catch (e) {
      for (const k of missing) store.delete(prefix + k);
      throw e;
    }
  }
  await Promise.all(waits);
  if (store.size > MAX) for (const k of [...store.keys()].slice(0, store.size - MAX)) store.delete(k);
  return out;
}
