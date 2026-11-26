import { useEffect, useReducer, useRef } from 'react';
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
  /** Called once per committed answer (on "next" or when finishing). */
  onAnswer?: (item: PresentedQuestion, answer: ItemAnswer) => void;
  onFinish: (state: QuizState) => void;
  title?: string;
}

const CONFIDENCE: { value: Confidence; label: string; key: string }[] = [
  { value: 'sure', label: 'Seguro', key: 'S' },
  { value: 'doubt', label: 'Dudo', key: 'D' },
  { value: 'guess', label: 'A ciegas', key: 'C' },
];

export function QuizRunner({ items, feedback, onAnswer, onFinish, title }: QuizRunnerProps) {
  const [state, dispatch] = useReducer(quizReducer, undefined, () =>
    createQuiz(items, feedback, Date.now()),
  );
  const reported = useRef(new Set<number>());

  // Report committed answers exactly once.
  useEffect(() => {
    state.answers.forEach((a, i) => {
      const item = state.items[i];
      if (a && item && !reported.current.has(i)) {
        reported.current.add(i);
        onAnswer?.(item, a);
      }
    });
    if (state.finished) onFinish(state);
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

  if (state.finished) return null;
  const item = state.items[state.index]!;
  const q = item.question;
  const module = catalog.modulesById.get(q.moduleId);
  const topic = module?.topics.find((t) => t.id === q.topicId);
  const showResult = feedback === 'immediate' && state.revealed;
  const isLast = state.index === state.items.length - 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">
          {title ? `${title} · ` : ''}Pregunta {state.index + 1} de {state.items.length}
        </span>
        <span className="muted">
          {module?.name} · {topic?.name} · Dificultad {q.difficulty}
          {q.status === 'unverified' && ' · Sin verificar'}
        </span>
      </div>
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
          onClick={() => dispatch({ type: 'next', now: Date.now() })}
        >
          {feedback === 'immediate' && !state.revealed
            ? 'Corregir'
            : isLast
              ? 'Terminar'
              : 'Siguiente'}{' '}
          <span className="kbd">Intro</span>
        </button>
        <button
          type="button"
          className="btn ml-auto"
          onClick={() => {
            if (
              window.confirm('¿Terminar ahora? Las preguntas sin responder cuentan como en blanco.')
            )
              dispatch({ type: 'finish', now: Date.now() });
          }}
        >
          Terminar ahora
        </button>
      </div>
      <p className="muted">
        Teclado: <span className="kbd">1</span>–<span className="kbd">4</span> elegir opción,{' '}
        <span className="kbd">B</span> en blanco, <span className="kbd">S</span>/
        <span className="kbd">D</span>/<span className="kbd">C</span> seguridad,{' '}
        <span className="kbd">Intro</span> continuar.
      </p>
    </div>
  );
}
