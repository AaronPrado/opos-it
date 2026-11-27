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

/** Remaining time as mm:ss, or h:mm:ss from one hour up. Rounds seconds up, never negative. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
