import { useState } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { LEITNER_BOXES, LEITNER_INTERVALS } from '../../domain/leitner';
import { presentQuestion, type PresentedQuestion } from '../../domain/presentation';
import { summarize, type QuizState } from '../../domain/quizSession';
import { shuffle } from '../../domain/random';
import { QuizRunner } from '../../components/QuizRunner';
import { QuizReview } from '../../components/QuizReview';
import { ResultSummary } from '../../components/ResultSummary';
import { db, type SessionRecord } from '../../data/db';
import { finishSession, startSession } from '../../data/progress';
import { useDueCards, useLeitnerCards } from '../../hooks/useProgress';
import { useActiveProfile } from '../../hooks/useSettings';
import { useAnswerRecorder } from '../../hooks/useAnswerRecorder';

type Stage =
  | { name: 'overview' }
  | { name: 'running'; session: SessionRecord; items: PresentedQuestion[] }
  | { name: 'done'; state: QuizState };

export function ReviewPage() {
  const catalog = useCatalog();
  const cards = useLeitnerCards();
  const due = useDueCards();
  const { exam, settings } = useActiveProfile();
  const recorder = useAnswerRecorder();
  const [stage, setStage] = useState<Stage>({ name: 'overview' });
  const [limit, setLimit] = useState(30);

  async function start() {
    // Lowest boxes first; shuffle inside the selection so the order is not predictable.
    const selected = due.slice(0, limit);
    const items = shuffle(selected).map((c) =>
      presentQuestion(catalog.questionsById.get(c.questionId)!, {
        shuffleOptions: settings.shuffleOptions,
      }),
    );
    const session = await startSession(db, {
      mode: 'review',
      profileId: exam.id,
      questionIds: items.map((i) => i.question.id),
      config: { limit },
    });
    setStage({ name: 'running', session, items });
  }

  if (stage.name === 'running') {
    const { session } = stage;
    return (
      <QuizRunner
        title="Repaso"
        items={stage.items}
        feedback="immediate"
        onAnswer={(item, answer) => recorder.onAnswer(session, item, answer)}
        onFinish={async (state) => {
          await recorder.flush(session, state);
          await finishSession(db, session.id, summarize(state));
          setStage({ name: 'done', state });
        }}
      />
    );
  }

  if (stage.name === 'done') {
    const s = summarize(stage.state);
    return (
      <div className="space-y-4">
        <h1 className="page-title">Repaso terminado</h1>
        <ResultSummary
          stats={[
            { label: 'Aciertos', value: s.correct, tone: 'success' },
            { label: 'Fallos', value: s.wrong, tone: 'danger' },
            { label: 'En blanco', value: s.blank },
            { label: 'Preguntas', value: s.total },
          ]}
        />
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setStage({ name: 'overview' })}
        >
          Volver al repaso
        </button>
        <QuizReview state={stage.state} />
      </div>
    );
  }

  // Earliest day after today with cards due, for the "next review" hint.
  const dueIds = new Set(due.map((c) => c.questionId));
  const upcoming = cards
    .filter((c) => !dueIds.has(c.questionId))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const firstDay = upcoming[0] ? new Date(upcoming[0].dueAt).toDateString() : null;
  const nextDue = firstDay
    ? {
        date: new Date(upcoming[0]!.dueAt).toLocaleDateString('es-ES', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }),
        count: upcoming.filter((c) => new Date(c.dueAt).toDateString() === firstDay).length,
      }
    : null;

  const byBox = Array.from(
    { length: LEITNER_BOXES },
    (_, i) => cards.filter((c) => c.box === i + 1).length,
  );

  return (
    <div className="space-y-4">
      <h1 className="page-title">Repaso espaciado</h1>
      <p className="page-lead">
        Sistema Leitner de {LEITNER_BOXES} cajas. Entran las preguntas que fallas o dejas en blanco
        y las que marcas como «dudo» o «a ciegas», en cualquier modo. En el repaso, cada acierto
        seguro sube la pregunta una caja y la vuelve a programar más adelante ({' '}
        {LEITNER_INTERVALS.join(', ')} días); un fallo o una duda la devuelve a la caja 1. Al
        acertar en la última caja, sale del sistema.
      </p>

      <div className="card space-y-3">
        <p>
          <span className="stat-value">{due.length}</span>{' '}
          {due.length === 1 ? 'pregunta para repasar hoy' : 'preguntas para repasar hoy'}
        </p>
        {nextDue ? (
          <p className="muted">
            Próximo repaso: {nextDue.date} ({nextDue.count}{' '}
            {nextDue.count === 1 ? 'pregunta' : 'preguntas'}). Las preguntas que fallas o marcas con
            dudas hoy entran en el repaso de mañana.
          </p>
        ) : (
          cards.length === 0 && (
            <p className="muted">
              Todavía no hay preguntas en el repaso. Entran las que fallas, dejas en blanco o marcas
              como «dudo» o «a ciegas» en cualquier modo, a partir del día siguiente.
            </p>
          )
        )}
        <div className="flex flex-wrap items-center gap-3">
          <label className="label" htmlFor="r-limit">
            Máximo por sesión
          </label>
          <input
            id="r-limit"
            type="number"
            min={1}
            className="input w-24"
            value={limit}
            onChange={(e) => setLimit(Math.max(1, Number(e.target.value) || 1))}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={due.length === 0}
            onClick={() => void start()}
          >
            {due.length
              ? `Repasar ${Math.min(limit, due.length)} preguntas`
              : 'Nada que repasar hoy'}
          </button>
        </div>
      </div>

      <table className="card w-full text-sm">
        <thead>
          <tr className="text-left">
            <th className="py-1 font-medium">Caja</th>
            <th className="py-1 font-medium">Intervalo</th>
            <th className="py-1 font-medium">Preguntas</th>
          </tr>
        </thead>
        <tbody>
          {byBox.map((n, i) => (
            <tr key={i} className="border-t border-slate-200 dark:border-slate-800">
              <td className="py-1">{i + 1}</td>
              <td>
                {LEITNER_INTERVALS[i]} {LEITNER_INTERVALS[i] === 1 ? 'día' : 'días'}
              </td>
              <td>{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
