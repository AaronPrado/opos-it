import type { Dispatch } from 'react';
import {
  primaryActionLabel,
  unansweredCount,
  type QuizAction,
  type QuizState,
} from '../../domain/quizSession';

/** Action bar (fixed at the bottom on phones) and keyboard help. */
export function QuizActions({
  state,
  dispatch,
}: {
  state: QuizState;
  dispatch: Dispatch<QuizAction>;
}) {
  const immediate = state.feedback === 'immediate';
  const now = () => Date.now();

  function finish() {
    const pending = unansweredCount(state);
    const verb = immediate ? 'Terminar' : 'Entregar el examen';
    const msg =
      pending > 0
        ? `¿${verb}? Hay ${pending} preguntas sin responder, que contarán como en blanco.`
        : immediate
          ? '¿Terminar la sesión?'
          : '¿Entregar el examen y ver la nota?';
    if (window.confirm(msg)) dispatch({ type: 'finish', now: now() });
  }

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-800 dark:bg-slate-900/95 sm:dark:bg-transparent">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
          {!immediate && (
            <button
              type="button"
              className="btn"
              disabled={state.index === 0}
              onClick={() => dispatch({ type: 'goto', index: state.index - 1, now: now() })}
            >
              Anterior <span className="kbd">&larr;</span>
            </button>
          )}
          {immediate ? (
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
            disabled={immediate && !state.revealed && state.selected === null}
            onClick={() => dispatch({ type: 'next', now: now() })}
          >
            {primaryActionLabel(state)} <span className="kbd">Intro</span>
          </button>
          <button type="button" className="btn btn-ghost sm:ml-auto" onClick={finish}>
            {immediate ? 'Terminar' : 'Entregar examen'}
          </button>
        </div>
      </div>
      <p className="muted keyboard-help hidden sm:block">
        Teclado: <span className="kbd">1</span>–<span className="kbd">4</span> elegir,{' '}
        <span className="kbd">S</span>/<span className="kbd">D</span>/<span className="kbd">C</span>{' '}
        seguridad,{' '}
        {immediate ? (
          <>
            <span className="kbd">Intro</span> corregir y continuar, <span className="kbd">B</span>{' '}
            no la sé.
          </>
        ) : (
          <>
            <span className="kbd">Intro</span> siguiente, <span className="kbd">&larr;</span>{' '}
            anterior, <span className="kbd">B</span> quitar respuesta. Las preguntas sin responder
            cuentan como en blanco.
          </>
        )}
      </p>
    </>
  );
}
