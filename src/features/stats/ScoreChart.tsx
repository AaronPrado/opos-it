import { useState } from 'react';

export interface ScorePoint {
  date: string;
  score: number;
}

/**
 * Line chart of mock exam grades (single series, so no legend: the heading names it).
 * A dashed neutral reference line marks the minimum. Hover or focus a point for details.
 */
export function ScoreChart({
  points,
  max,
  min,
}: {
  points: ScorePoint[];
  max: number;
  min: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const W = 640;
  const H = 220;
  const pad = { l: 36, r: 16, t: 12, b: 28 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.score)}`).join(' ');
  const a = active !== null ? points[active] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Evolución de la nota de los simulacros"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t)}
              y2={y(t)}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth={1}
            />
            <text
              x={pad.l - 6}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-slate-500 text-[11px]"
            >
              {t}
            </text>
          </g>
        ))}
        <line
          x1={pad.l}
          x2={W - pad.r}
          y1={y(min)}
          y2={y(min)}
          className="stroke-slate-500"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <text
          x={W - pad.r}
          y={y(min) - 5}
          textAnchor="end"
          className="fill-slate-600 text-[11px] dark:fill-slate-400"
        >
          Mínimo {min}
        </text>
        <path
          d={path}
          fill="none"
          className="stroke-brand-600 dark:stroke-brand-400"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <g key={i}>
            <circle
              cx={x(i)}
              cy={y(p.score)}
              r={active === i ? 6 : 4}
              className="fill-brand-600 stroke-white dark:fill-brand-400 dark:stroke-slate-900"
              strokeWidth={2}
            />
            {/* Larger invisible hit target */}
            <circle
              cx={x(i)}
              cy={y(p.score)}
              r={14}
              fill="transparent"
              tabIndex={0}
              aria-label={`${p.date}: ${p.score} sobre ${max}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            />
          </g>
        ))}
        {points.length > 1 &&
          [0, points.length - 1].map((i) => (
            <text
              key={i}
              x={x(i)}
              y={H - 8}
              textAnchor={i ? 'end' : 'start'}
              className="fill-slate-500 text-[11px]"
            >
              {points[i]!.date}
            </text>
          ))}
      </svg>
      {a && (
        <div
          className="pointer-events-none absolute rounded border border-slate-300 bg-white px-2 py-1 text-xs shadow dark:border-slate-700 dark:bg-slate-900"
          style={{
            left: `${(x(active!) / W) * 100}%`,
            top: `${(y(a.score) / H) * 100}%`,
            transform: 'translate(-50%, -130%)',
          }}
        >
          {a.date}: <strong>{a.score.toLocaleString('es-ES')}</strong> / {max}
        </div>
      )}
    </div>
  );
}
