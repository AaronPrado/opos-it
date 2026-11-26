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
      className={`font-mono text-sm font-semibold ${warn ? 'text-red-700 dark:text-red-400' : ''}`}
      aria-label="Tiempo restante"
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
}: QuizRunnerProps) {
  const [state, dispatch] = useReducer(
    quizReducer,
    undefined,
    () => initialState ?? createQuiz(items, feedback, Date.now()),
  );
  // Answers already committed before a resume were reported then; do not report them twice.
  const reported = useRef(
    new Set<number>((initialState?.answers ?? []).flatMap((a, i) => (a ? [i] : []))),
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">
          {title ? `${title} · ` : ''}Pregunta {state.index + 1} de {state.items.length}
        </span>
        {deadline !== undefined && (
          <Countdown
            deadline={deadline}
            onExpire={() => dispatch({ type: 'finish', now: now() })}
          />
        )}
      </div>
      <p className="muted -mt-2">
        {module?.name} · {topic?.name} · Dificultad {q.difficulty}
        {q.status === 'unverified' && ' · Sin verificar'}
      </p>

      {feedback === 'end' ? (
        <nav aria-label="Preguntas" className="flex flex-wrap gap-1">
          {state.items.map((it, i) => {
            const a = state.answers[i];
            const current = i === state.index;
            const style = current
              ? 'border-blue-600 bg-blue-600 text-white'
              : a && a.chosen !== null
                ? 'border-slate-400 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                : 'border-slate-300 dark:border-slate-700';
            return (
              <button
                key={it.question.id}
                type="button"
                onClick={() => dispatch({ type: 'goto', index: i, now: now() })}
                className={`h-7 min-w-7 rounded border px-1 font-mono text-xs ${style}`}
                aria-current={current ? 'step' : undefined}
                aria-label={`Pregunta ${i + 1}${a ? (a.chosen === null ? ', en blanco' : ', respondida') : ''}`}
              >
                {i + 1}
              </button>
            );
          })}
        </nav>
      ) : (
        <div
          className="h-1.5 w-full rounded bg-slate-200 dark:bg-slate-800"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={state.items.length}
          aria-valuenow={state.index}
        >
          <div
            className="h-full rounded bg-blue-600"
            style={{ width: `${(state.index / state.items.length) * 100}%` }}
          />
        </div>
      )}

      <div className="card">
        <Markdown>{q.stem}</Markdown>
      </div>

      <ol className="space-y-2" aria-label="Opciones">
        {item.order.map((original, displayIndex) => {
          const selected = state.selected === original;
          const isRight = original === q.correct;
          let style =
            'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800';
          if (showResult && isRight) style = 'border-green-600 bg-green-50 dark:bg-green-950';
          else if (showResult && selected) style = 'border-red-600 bg-red-50 dark:bg-red-950';
          else if (selected) style = 'border-blue-600 bg-blue-50 dark:bg-blue-950';
          return (
            <li key={original}>
              <button
                type="button"
                onClick={() => dispatch({ type: 'select', displayIndex })}
                disabled={state.revealed}
                aria-pressed={selected}
                className={`flex w-full items-start gap-3 rounded-md border bg-white px-3 py-2.5 text-left dark:bg-slate-900 ${style}`}
              >
                <span className="font-mono text-sm font-semibold">
                  {OPTION_LETTERS[displayIndex]}
                </span>
                <span className="flex-1">
                  <InlineMarkdown>{q.options[original]!}</InlineMarkdown>
                </span>
                {showResult && isRight && (
                  <span className="text-sm text-green-700 dark:text-green-400">Correcta</span>
                )}
                {showResult && selected && !isRight && (
                  <span className="text-sm text-red-700 dark:text-red-400">Tu respuesta</span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <span className="label mr-1">Seguridad:</span>
        {CONFIDENCE.map((c) => (
          <button
            key={c.value}
            type="button"
            className={`btn ${state.confidence === c.value ? 'btn-primary' : ''}`}
            aria-pressed={state.confidence === c.value}
            disabled={state.revealed}
            onClick={() => dispatch({ type: 'confidence', value: c.value })}
          >
            {c.label} <span className="kbd">{c.key}</span>
          </button>
        ))}
      </div>

      {showResult && (
        <div className="card" aria-live="polite">
          <p className="mb-1 font-semibold">
            {state.selected === null
              ? 'En blanco.'
              : state.selected === q.correct
                ? 'Correcto.'
                : 'Incorrecto.'}{' '}
            La respuesta correcta es la {OPTION_LETTERS[item.order.indexOf(q.correct)]}.
          </p>
          <Markdown>{q.explanation}</Markdown>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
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
        <button
          type="button"
          className="btn"
          onClick={() => dispatch({ type: 'blank' })}
          disabled={state.revealed}
        >
          Dejar en blanco <span className="kbd">B</span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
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
          className="btn ml-auto"
          onClick={() => {
            const pending = state.items.filter((_, i) =>
              i === state.index
                ? state.selected === null
                : !state.answers[i] || state.answers[i]!.chosen === null,
            ).length;
            const msg =
              pending > 0
                ? `¿Terminar ahora? Hay ${pending} preguntas sin responder, que contarán como en blanco.`
                : '¿Terminar y corregir?';
            if (window.confirm(msg)) dispatch({ type: 'finish', now: now() });
          }}
        >
          Terminar ahora
        </button>
      </div>
      <p className="muted keyboard-help">
        Teclado: <span className="kbd">1</span>–<span className="kbd">4</span> elegir opción,{' '}
        <span className="kbd">B</span> en blanco, <span className="kbd">S</span>/
        <span className="kbd">D</span>/<span className="kbd">C</span> seguridad,{' '}
        <span className="kbd">Intro</span> continuar
        {feedback === 'end' && (
          <>
            , <span className="kbd">&larr;</span> anterior
          </>
        )}
        .
      </p>
    </div>
  );
}
