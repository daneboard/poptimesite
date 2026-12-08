/** Porcentagens de enquete, como no poll() do protótipo (Math.round). */
export interface PollView {
  voted: boolean;
  total: number;
  totalLabel: string;
  options: { label: string; pct: number; mark: string; op: number }[];
}

export function pollView(labels: string[], counts: number[] | undefined, mine: number | null | undefined): PollView {
  const voted = mine !== undefined && mine !== null;
  const c = labels.map((_, i) => (counts && counts[i]) || 0);
  const total = c.reduce((a, b) => a + b, 0);
  return {
    voted,
    total,
    totalLabel: total.toLocaleString('pt-BR') + (total === 1 ? ' voto' : ' votos'),
    options: labels.map((l, i) => ({
      label: l,
      pct: total ? Math.round((c[i] * 100) / total) : 0,
      mark: mine === i ? '  ✓' : '',
      op: mine === i ? 0.42 : 0.16,
    })),
  };
}

export function ratingAverage(counts: number[]): { avg: number; total: number } {
  const total = counts.reduce((a, b) => a + b, 0);
  const avg = total ? counts.reduce((acc, c, i) => acc + c * (i + 1), 0) / total : 0;
  return { avg, total };
}
