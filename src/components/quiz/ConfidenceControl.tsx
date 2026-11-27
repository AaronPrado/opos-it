import type { Dispatch } from 'react';
import type { Confidence, QuizAction } from '../../domain/quizSession';

const OPTIONS: { value: Confidence; label: string; key: string }[] = [
  { value: 'sure', label: 'Seguro', key: 'S' },
  { value: 'doubt', label: 'Dudo', key: 'D' },
  { value: 'guess', label: 'A ciegas', key: 'C' },
];

/** Segmented control for the confidence marker. Locked once the answer is checked. */
export function ConfidenceControl({
  value,
  locked,
  dispatch,
}: {
  value: Confidence;
  locked: boolean;
  dispatch: Dispatch<QuizAction>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="label" id="confidence-label">
        Seguridad
      </span>
      <div
        role="radiogroup"
        aria-labelledby="confidence-label"
        className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-xs dark:border-slate-700 dark:bg-slate-900"
      >
        {OPTIONS.map((c) => {
          const on = value === c.value;
          return (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={locked}
              onClick={() => dispatch({ type: 'confidence', value: c.value })}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-default ${
                on
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-600 enabled:hover:bg-slate-100 dark:text-slate-300 dark:enabled:hover:bg-slate-800'
              }`}
            >
              {c.label}
              <span className="kbd hidden sm:inline">{c.key}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
