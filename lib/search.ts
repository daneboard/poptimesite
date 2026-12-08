/** Normaliza para busca: minúsculas e sem acento (igual ao norm() do protótipo). */
export function norm(t: string): string {
  return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Expande o termo com os sinônimos do admin (Busca e SEO). */
export function expandQuery(q: string, synonyms: { from: string; to: string }[]): string[] {
  const n = norm(q.trim());
  if (!n) return [];
  const out = new Set([n]);
  for (const s of synonyms) {
    const f = norm(s.from), t = norm(s.to);
    if (n === f || n.includes(f)) out.add(n.replace(f, t));
    if (n === t) out.add(f);
  }
  return [...out];
}

export function matches(haystack: string, terms: string[]): boolean {
  if (!terms.length) return true;
  const h = norm(haystack);
  return terms.some((t) => h.indexOf(t) >= 0);
}

export function slugify(t: string): string {
  return norm(t).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
