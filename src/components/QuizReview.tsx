import { InlineMarkdown, Markdown } from './Markdown';
import { OPTION_LETTERS } from '../domain/presentation';
import type { QuizState } from '../domain/quizSession';
import { NotesExcerpt } from './quiz/NotesExcerpt';

const CONFIDENCE_LABEL = { sure: 'Seguro', doubt: 'Dudo', guess: 'A ciegas' } as const;

/** Full review of a finished quiz: every question with the user's answer and the explanation. */
export function QuizReview({ state }: { state: QuizState }) {
  return (
    <ol className="space-y-3">
      {state.items.map((item, i) => {
        const a = state.answers[i];
        const q = item.question;
        const result =
          !a || a.chosen === null
            ? 'En blanco'
            : a.chosen === q.correct
              ? 'Correcta'
              : 'Incorrecta';
        const color =
          result === 'Correcta'
            ? 'text-emerald-700 dark:text-emerald-400'
            : result === 'Incorrecta'
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-slate-600 dark:text-slate-400';
        return (
          <li key={q.id} className="card">
            <details>
              <summary className="cursor-pointer">
                <span className="font-medium">{i + 1}. </span>
                <span className={`font-medium ${color}`}>{result}</span>
                <span className="muted">
                  {' '}
                  · {a
                    ? `${CONFIDENCE_LABEL[a.confidence]} · ${Math.round(a.ms / 1000)} s`
                    : ''} · {q.id}
                </span>
              </summary>
              <div className="mt-2">
                <Markdown>{q.stem}</Markdown>
                <ul className="my-2 space-y-1">
                  {item.order.map((orig, d) => (
                    <li
                      key={orig}
                      className={
                        orig === q.correct
                          ? 'font-medium text-emerald-700 dark:text-emerald-400'
                          : orig === a?.chosen
                            ? 'text-rose-700 line-through dark:text-rose-400'
                            : ''
                      }
                    >
                      {OPTION_LETTERS[d]}. <InlineMarkdown>{q.options[orig]!}</InlineMarkdown>
                    </li>
                  ))}
                </ul>
                <Markdown className="border-t border-slate-200 pt-2 dark:border-slate-800">
                  {q.explanation}
                </Markdown>
                <NotesExcerpt questionId={q.id} />
              </div>
            </details>
          </li>
        );
      })}
    </ol>
  );
}
