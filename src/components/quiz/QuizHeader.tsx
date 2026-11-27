import type { Dispatch } from 'react';
import type { QuizAction, QuizState } from '../../domain/quizSession';
import { catalog } from '../../content/appCatalog';
import { CountdownTimer } from '../CountdownTimer';

/** Title, counter, timer, progress bar, question navigator (end mode) and metadata badges. */
export function QuizHeader({
  state,
  dispatch,
  title,
  deadline,
}: {
  state: QuizState;
  dispatch: Dispatch<QuizAction>;
  title?: string;
  deadline?: number;
}) {
  const q = state.items[state.index]!.question;
  const module = catalog.modulesById.get(q.moduleId);
  const topic = module?.topics.find((t) => t.id === q.topicId);
  const answered = state.answers.filter(Boolean).length;
  const progress = state.feedback === 'end' ? answered : state.index + (state.revealed ? 1 : 0);

  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {title && <p className="eyebrow">{title}</p>}
          <p className="num text-lg font-semibold tracking-tight">
            Pregunta {state.index + 1}{' '}
            <span className="font-normal text-slate-500 dark:text-slate-400">
              de {state.items.length}
            </span>
          </p>
        </div>
        {deadline !== undefined && (
          <CountdownTimer
            deadline={deadline}
            onExpire={() => dispatch({ type: 'finish', now: Date.now() })}
          />
        )}
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
        role="progressbar"
        aria-label={state.feedback === 'end' ? 'Preguntas respondidas' : 'Progreso'}
        aria-valuemin={0}
        aria-valuemax={state.items.length}
        aria-valuenow={progress}
      >
        <div
          className="h-full rounded-full bg-brand-600 transition-[width] duration-300 dark:bg-brand-500"
          style={{ width: `${(progress / state.items.length) * 100}%` }}
        />
      </div>
      {state.feedback === 'end' && (
        <nav aria-label="Preguntas" className="flex flex-wrap gap-1.5">
          {state.items.map((it, i) => {
            const a = state.answers[i];
            const current = i === state.index;
            const style = current
              ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500'
              : a && a.chosen !== null
                ? 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-200'
                : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400';
            return (
              <button
                key={it.question.id}
                type="button"
                onClick={() => dispatch({ type: 'goto', index: i, now: Date.now() })}
                className={`num h-8 min-w-8 rounded-md border px-1.5 text-xs font-medium transition-colors ${style}`}
                aria-current={current ? 'step' : undefined}
                aria-label={`Pregunta ${i + 1}${a ? (a.chosen === null ? ', en blanco' : ', respondida') : ''}`}
              >
                {i + 1}
              </button>
            );
          })}
        </nav>
      )}
      <div className="flex flex-wrap gap-1.5">
        <span className="badge">{module?.name}</span>
        <span className="badge">{topic?.name}</span>
        <span className="badge">Dificultad {q.difficulty}</span>
        {q.status === 'unverified' && <span className="badge badge-warning">Sin verificar</span>}
      </div>
    </header>
  );
}
