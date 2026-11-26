/** Whole days from `today` to `target` (ISO dates), using local calendar days. */
export function daysUntil(target: string, today = new Date()): number {
  const [y, m, d] = target.split('-').map(Number) as [number, number, number];
  const t = new Date(y, m - 1, d);
  const n = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((t.getTime() - n.getTime()) / 86_400_000);
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
