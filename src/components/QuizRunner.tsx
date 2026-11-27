import { useEffect, useReducer, useRef, useState } from 'react';
import { InlineMarkdown, Markdown } from './Markdown';
import {
  createQuiz,
  quizReducer,
  type Confidence,
  type FeedbackMode,
  type ItemAnswer,
  type QuizState,
} from '../domain/quizSession';
import { OPTION_LETTERS, type PresentedQuestion } from '../domain/presentation';
import { catalog } from '../content/appCatalog';

export interface QuizRunnerProps {
  items: PresentedQuestion[];
  feedback: FeedbackMode;
  /**
   * Immediate mode only: called once per committed answer, so progress is saved even if
   * the user leaves. In "end" mode answers can be revised, so callers store them on finish.
   */
  onAnswer?: (item: PresentedQuestion, answer: ItemAnswer) => void;
  onFinish: (state: QuizState) => void;
  title?: string;
  /** Epoch ms. When reached, the quiz finishes automatically. */
  deadline?: number;
  /** Resume a quiz saved earlier (answers already reported are not reported again). */
  initialState?: QuizState;
  /** Called after every change, e.g. to save the quiz so it can be resumed. */
  onStateChange?: (state: QuizState) => void;
  /**
   * When resuming: indexes whose answers are confirmed stored. Other committed answers are
   * reported again (a reload can interrupt a pending write). Defaults to every committed answer.
   */
  recordedIndexes?: number[];
}

const CONFIDENCE: { value: Confidence; label: string; key: string }[] = [
  { value: 'sure', label: 'Seguro', key: 'S' },
  { value: 'doubt', label: 'Dudo', key: 'D' },
  { value: 'guess', label: 'A ciegas', key: 'C' },
];

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function Countdown({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const expired = useRef(false);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const left = deadline - now;
  useEffect(() => {
    if (left <= 0 && !expired.current) {
      expired.current = true;
      onExpire();
    }
  }, [left, onExpire]);
  const warn = left < 5 * 60_000;
  return (
    <span
      className={`num inline-flex items-center rounded-lg border px-3 py-1.5 font-mono text-base font-semibold ${
        warn
          ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
          : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
      }`}
      aria-label="Tiempo restante"
      role="timer"
    >
      {formatClock(left)}
    </span>
  );
}

export function QuizRunner({
  items,
  feedback,
  onAnswer,
  onFinish,
  title,
  deadline,
  initialState,
  onStateChange,
  recordedIndexes,
}: QuizRunnerProps) {
  const [state, dispatch] = useReducer(
    quizReducer,
    undefined,
    () => initialState ?? createQuiz(items, feedback, Date.now()),
  );
  // Answers already committed before a resume were reported then; do not report them twice.
  const reported = useRef(
    new Set<number>(
      recordedIndexes ?? (initialState?.answers ?? []).flatMap((a, i) => (a ? [i] : [])),
    ),
  );
  const finished = useRef(false);

  useEffect(() => {
    if (!state.finished) onStateChange?.(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Closing the tab in the middle of a test: ask first (the quiz can also be resumed).
  useEffect(() => {
    if (state.finished) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state.finished]);

  useEffect(() => {
    if (feedback === 'immediate') {
      state.answers.forEach((a, i) => {
        const item = state.items[i];
        if (a && item && !reported.current.has(i)) {
          reported.current.add(i);
          onAnswer?.(item, a);
        }
      });
    }
    if (state.finished && !finished.current) {
      finished.current = true;
      onFinish(state);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.answers, state.finished]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const k = e.key.toLowerCase();
      if (/^[1-4]$/.test(k)) dispatch({ type: 'select', displayIndex: Number(k) - 1 });
      else if (k === 'b') dispatch({ type: 'blank' });
      else if (k === 's') dispatch({ type: 'confidence', value: 'sure' });
      else if (k === 'd') dispatch({ type: 'confidence', value: 'doubt' });
      else if (k === 'c') dispatch({ type: 'confidence', value: 'guess' });
      else if (k === 'enter') dispatch({ type: 'next', now: Date.now() });
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ArrowLeft needs the current index; a ref avoids re-binding the listener on every move.
  const indexRef = useRef(state.index);
  useEffect(() => {
    indexRef.current = state.index;
  }, [state.index]);
  useEffect(() => {
    function onArrow(e: KeyboardEvent) {
      if (feedback !== 'end' || e.key !== 'ArrowLeft') return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      dispatch({ type: 'goto', index: indexRef.current - 1, now: Date.now() });
    }
    window.addEventListener('keydown', onArrow);
    return () => window.removeEventListener('keydown', onArrow);
  }, [feedback]);

  if (state.finished) return null;
  const item = state.items[state.index]!;
  const q = item.question;
  const module = catalog.modulesById.get(q.moduleId);
  const topic = module?.topics.find((t) => t.id === q.topicId);
  const showResult = feedback === 'immediate' && state.revealed;
  const isLast = state.index === state.items.length - 1;
  const answeredCount = state.answers.filter(Boolean).length;
  const now = () => Date.now();

  const progress = feedback === 'end' ? answeredCount : state.index + (state.revealed ? 1 : 0);
  const verdict =
    state.selected === null ? 'blank' : state.selected === q.correct ? 'correct' : 'wrong';

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24 sm:pb-0">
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
            <Countdown
              deadline={deadline}
              onExpire={() => dispatch({ type: 'finish', now: now() })}
            />
          )}
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
          role="progressbar"
          aria-label={feedback === 'end' ? 'Preguntas respondidas' : 'Progreso'}
          aria-valuemin={0}
          aria-valuemax={state.items.length}
          aria-valuenow={progress}
        >
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-300 dark:bg-brand-500"
            style={{ width: `${(progress / state.items.length) * 100}%` }}
          />
        </div>
        {feedback === 'end' && (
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
                  onClick={() => dispatch({ type: 'goto', index: i, now: now() })}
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

      <section className="card text-[1.05rem] leading-relaxed" aria-label="Enunciado">
        <Markdown>{q.stem}</Markdown>
      </section>

      <ol className="space-y-2.5" aria-label="Opciones">
        {item.order.map((original, displayIndex) => {
          const selected = state.selected === original;
          const isRight = original === q.correct;
          let box =
            'border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700 dark:hover:bg-slate-800/60';
          let letter =
            'border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
          if (showResult && isRight) {
            box = 'border-emerald-500 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950/60';
            letter = 'border-emerald-600 bg-emerald-600 text-white';
          } else if (showResult && selected) {
            box = 'border-rose-500 bg-rose-50 dark:border-rose-600 dark:bg-rose-950/60';
            letter = 'border-rose-600 bg-rose-600 text-white';
          } else if (showResult) {
            box = 'border-slate-200 bg-white opacity-70 dark:border-slate-800 dark:bg-slate-900';
          } else if (selected) {
            box =
              'border-brand-500 bg-brand-50 ring-1 ring-brand-500 dark:border-brand-500 dark:bg-brand-950';
            letter =
              'border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500';
          }
          return (
            <li key={original}>
              <button
                type="button"
                onClick={() => dispatch({ type: 'select', displayIndex })}
                disabled={state.revealed}
                aria-pressed={selected}
                className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left shadow-xs transition-colors disabled:cursor-default ${box}`}
              >
                <span
                  className={`mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${letter}`}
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

      <div className="flex flex-wrap items-center gap-3">
        <span className="label" id="confidence-label">
          Seguridad
        </span>
        <div
          role="radiogroup"
          aria-labelledby="confidence-label"
          className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-xs dark:border-slate-700 dark:bg-slate-900"
        >
          {CONFIDENCE.map((c) => {
            const on = state.confidence === c.value;
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={state.revealed}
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

      {showResult && (
        <section
          aria-live="polite"
          className={`card border-l-4 ${
            verdict === 'correct'
              ? 'border-l-emerald-500'
              : verdict === 'wrong'
                ? 'border-l-rose-500'
                : 'border-l-slate-400'
          }`}
        >
          <p
            className={`mb-2 font-semibold ${
              verdict === 'correct'
                ? 'text-emerald-700 dark:text-emerald-400'
                : verdict === 'wrong'
                  ? 'text-rose-700 dark:text-rose-400'
                  : ''
            }`}
          >
            {verdict === 'blank'
              ? 'En blanco.'
              : verdict === 'correct'
                ? 'Correcto.'
                : 'Incorrecto.'}{' '}
            <span className="font-normal text-slate-700 dark:text-slate-300">
              La respuesta correcta es la {OPTION_LETTERS[item.order.indexOf(q.correct)]}.
            </span>
          </p>
          <Markdown className="text-slate-700 dark:text-slate-300">{q.explanation}</Markdown>
        </section>
      )}

      {/* Actions: fixed at the bottom on phones so they are always within reach. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-800 dark:bg-slate-900/95 sm:dark:bg-transparent">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
          {feedback === 'end' && (
            <button
              type="button"
              className="btn"
              disabled={state.index === 0}
              onClick={() => dispatch({ type: 'goto', index: state.index - 1, now: now() })}
            >
              Anterior <span className="kbd">&larr;</span>
            </button>
          )}
          {feedback === 'immediate' ? (
            <button
              type="button"
              className="btn"
              onClick={() => dispatch({ type: 'blank' })}
              disabled={state.revealed}
              title="Ver la respuesta sin contestar: cuenta como en blanco"
            >
              No la sé <span className="kbd">B</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => dispatch({ type: 'blank' })}
              disabled={state.selected === null}
            >
              Quitar respuesta <span className="kbd">B</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg flex-1 sm:flex-none"
            disabled={feedback === 'immediate' && !state.revealed && state.selected === null}
            onClick={() => dispatch({ type: 'next', now: now() })}
          >
            {feedback === 'immediate' && !state.revealed
              ? 'Corregir'
              : isLast && (feedback === 'immediate' || answeredCount >= state.items.length - 1)
                ? 'Terminar'
                : 'Siguiente'}{' '}
            <span className="kbd">Intro</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost sm:ml-auto"
            onClick={() => {
              const pending = state.items.filter((_, i) =>
                i === state.index
                  ? state.selected === null
                  : !state.answers[i] || state.answers[i]!.chosen === null,
              ).length;
              const msg =
                pending > 0
                  ? `¿${feedback === 'end' ? 'Entregar el examen' : 'Terminar'}? Hay ${pending} preguntas sin responder, que contarán como en blanco.`
                  : feedback === 'end'
                    ? '¿Entregar el examen y ver la nota?'
                    : '¿Terminar la sesión?';
              if (window.confirm(msg)) dispatch({ type: 'finish', now: now() });
            }}
          >
            {feedback === 'end' ? 'Entregar examen' : 'Terminar'}
          </button>
        </div>
      </div>
      <p className="muted keyboard-help hidden sm:block">
        {feedback === 'immediate' ? (
          <>
            Teclado: <span className="kbd">1</span>–<span className="kbd">4</span> elegir,{' '}
            <span className="kbd">S</span>/<span className="kbd">D</span>/
            <span className="kbd">C</span> seguridad, <span className="kbd">Intro</span> corregir y
            continuar, <span className="kbd">B</span> no la sé.
          </>
        ) : (
          <>
            Teclado: <span className="kbd">1</span>–<span className="kbd">4</span> elegir,{' '}
            <span className="kbd">S</span>/<span className="kbd">D</span>/
            <span className="kbd">C</span> seguridad, <span className="kbd">Intro</span> siguiente,{' '}
            <span className="kbd">&larr;</span> anterior, <span className="kbd">B</span> quitar
            respuesta. Las preguntas sin responder cuentan como en blanco.
          </>
        )}
      </p>
    </div>
  );
}
