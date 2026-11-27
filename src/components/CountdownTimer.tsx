import { useEffect, useState } from 'react';
import { formatClock } from '../domain/dates';
import { useLatest } from '../hooks/useLatest';

/**
 * Countdown to an absolute deadline (epoch ms). Calls `onExpire` once when it reaches zero.
 * Turns red below `warnBelowMs`.
 */
export function CountdownTimer({
  deadline,
  onExpire,
  warnBelowMs = 5 * 60_000,
}: {
  deadline: number;
  onExpire: () => void;
  warnBelowMs?: number;
}) {
  const [now, setNow] = useState(() => Date.now());
  const expire = useLatest(onExpire);

  useEffect(() => {
    let done = false;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (!done && t >= deadline) {
        done = true;
        expire.current();
      }
    };
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [deadline, expire]);

  const left = deadline - now;
  const warn = left < warnBelowMs;
  return (
    <span
      role="timer"
      aria-label="Tiempo restante"
      className={`num inline-flex items-center rounded-lg border px-3 py-1.5 font-mono text-base font-semibold ${
        warn
          ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
          : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
      }`}
    >
      {formatClock(left)}
    </span>
  );
}
