import type { Dispatch } from 'react';
import type { QuizAction, QuizState } from '../../domain/quizSession';
import { OPTION_LETTERS } from '../../domain/presentation';
import { InlineMarkdown } from '../Markdown';

type Look = { box: string; letter: string };

const IDLE: Look = {
  box: 'border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700 dark:hover:bg-slate-800/60',
  letter:
    'border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};
const SELECTED: Look = {
  box: 'border-brand-500 bg-brand-50 ring-1 ring-brand-500 dark:border-brand-500 dark:bg-brand-950',
  letter: 'border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500',
};
const RIGHT: Look = {
  box: 'border-emerald-500 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950/60',
  letter: 'border-emerald-600 bg-emerald-600 text-white',
};
const WRONG: Look = {
  box: 'border-rose-500 bg-rose-50 dark:border-rose-600 dark:bg-rose-950/60',
  letter: 'border-rose-600 bg-rose-600 text-white',
};
const DIMMED: Look = {
  box: 'border-slate-200 bg-white opacity-70 dark:border-slate-800 dark:bg-slate-900',
  letter: IDLE.letter,
};

/** The options of the current question, with selected, correct and wrong states. */
export function OptionList({
  state,
  dispatch,
}: {
  state: QuizState;
  dispatch: Dispatch<QuizAction>;
}) {
  const item = state.items[state.index]!;
  const q = item.question;
  const showResult = state.feedback === 'immediate' && state.revealed;

  return (
    <ol className="space-y-2.5" aria-label="Opciones">
      {item.order.map((original, displayIndex) => {
        const selected = state.selected === original;
        const isRight = original === q.correct;
        const look = showResult
          ? isRight
            ? RIGHT
            : selected
              ? WRONG
              : DIMMED
          : selected
            ? SELECTED
            : IDLE;
        return (
          <li key={original}>
            <button
              type="button"
              onClick={() => dispatch({ type: 'select', displayIndex })}
              disabled={state.revealed}
              aria-pressed={selected}
              className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left shadow-xs transition-colors disabled:cursor-default ${look.box}`}
            >
              <span
                className={`mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${look.letter}`}
              >
                {OPTION_LETTERS[displayIndex]}
              </span>
              <span className="flex-1 leading-relaxed">
                <InlineMarkdown>{q.options[original]!}</InlineMarkdown>
              </span>
              {showResult && isRight && <span className="badge badge-success">Correcta</span>}
              {showResult && selected && !isRight && (
                <span className="badge badge-danger">Tu respuesta</span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
