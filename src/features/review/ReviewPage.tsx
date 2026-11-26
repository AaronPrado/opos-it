import { useState } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { LEITNER_BOXES, LEITNER_INTERVALS } from '../../domain/leitner';
import { presentQuestion, type PresentedQuestion } from '../../domain/presentation';
import { summarize, type QuizState } from '../../domain/quizSession';
import { shuffle } from '../../domain/random';
import { QuizRunner } from '../../components/QuizRunner';
import { QuizReview } from '../../components/QuizReview';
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
        <h1 className="text-2xl font-semibold">Repaso terminado</h1>
        <div className="card flex flex-wrap gap-6">
          <p>
            <span className="text-2xl font-semibold">{s.correct}</span> aciertos
          </p>
          <p>
            <span className="text-2xl font-semibold">{s.wrong}</span> fallos
          </p>
          <p>
            <span className="text-2xl font-semibold">{s.blank}</span> en blanco
          </p>
        </div>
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

  const byBox = Array.from(
    { length: LEITNER_BOXES },
    (_, i) => cards.filter((c) => c.box === i + 1).length,
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Repaso espaciado</h1>
      <p className="muted">
        Sistema Leitner de {LEITNER_BOXES} cajas. Entran las preguntas que fallas o dejas en blanco
        y las que marcas como «dudo» o «a ciegas», en cualquier modo. En el repaso, cada acierto
        seguro sube la pregunta una caja y la vuelve a programar más adelante ({' '}
        {LEITNER_INTERVALS.join(', ')} días); un fallo o una duda la devuelve a la caja 1. Al
        acertar en la última caja, sale del sistema.
      </p>

      <div className="card space-y-3">
        <p>
          <span className="text-3xl font-semibold">{due.length}</span> preguntas para repasar hoy
        </p>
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
