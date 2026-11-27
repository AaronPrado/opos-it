import type { QuizState } from '../domain/quizSession';

/** Offers to resume a quiz that was interrupted (reload, closed tab, navigation). */
export function ResumeBanner({
  what,
  quiz,
  msLeft,
  onResume,
  onDiscard,
}: {
  what: string;
  quiz: QuizState;
  /** Remaining time, for timed quizzes (computed when the quiz was restored). */
  msLeft?: number;
  onResume: () => void;
  onDiscard: () => void;
}) {
  const answered = quiz.answers.filter((a) => a && a.chosen !== null).length;
  const left = msLeft ?? null;
  return (
    <div className="card space-y-2 border-brand-600 dark:border-brand-500" role="status">
      <p className="font-semibold">Tienes un {what} sin terminar.</p>
      <p className="text-sm">
        {answered} de {quiz.items.length} preguntas respondidas.
        {left !== null &&
          (left > 0
            ? ` Quedan ${Math.ceil(left / 60000)} minutos: el reloj ha seguido corriendo, como en el examen.`
            : ' El tiempo ya se ha agotado: al continuar verás el resultado con lo que respondiste.')}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={onResume}>
          {left !== null && left <= 0 ? 'Ver el resultado' : 'Continuar'}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (window.confirm('Se perderán las respuestas de ese intento. ¿Descartarlo?'))
              onDiscard();
          }}
        >
          Descartar
        </button>
      </div>
    </div>
  );
}
