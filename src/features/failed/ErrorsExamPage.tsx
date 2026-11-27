import { useState } from 'react';
import { restoreQuiz, serializeQuiz } from '../../domain/quizPersistence';
import { quizStorage } from '../../data/quizStorage';
import { ResumeBanner } from '../../components/ResumeBanner';
import { Link } from 'react-router-dom';
import { useCatalog } from '../../hooks/useCatalog';
import { buildErrorsExam, errorsExamOutcomes } from '../../domain/failedList';
import { useLiveQuery } from 'dexie-react-hooks';
import type { PresentedQuestion } from '../../domain/presentation';
import { summarize, type FeedbackMode, type QuizState } from '../../domain/quizSession';
import { QuizRunner } from '../../components/QuizRunner';
import { QuizReview } from '../../components/QuizReview';
import { ResultSummary } from '../../components/ResultSummary';
import { ModuleChecklist } from '../../components/ModuleChecklist';
import { InlineMarkdown } from '../../components/Markdown';
import { db, type SessionRecord } from '../../data/db';
import { finishSession, startSession, type RecordResult } from '../../data/progress';
import { useFailed } from '../../hooks/useProgress';
import { useActiveProfile, useSettings } from '../../hooks/useSettings';
import { useAnswerRecorder } from '../../hooks/useAnswerRecorder';

type Stage =
  | { name: 'setup' }
  | {
      name: 'running';
      session: SessionRecord;
      items: PresentedQuestion[];
      feedback: FeedbackMode;
      initialState?: QuizState;
      recordedIndexes?: number[];
    }
  | { name: 'done'; state: QuizState; results: RecordResult[] };

export function ErrorsExamPage() {
  const catalog = useCatalog();
  const entries = useFailed();
  const { exam, settings } = useActiveProfile();
  const recorder = useAnswerRecorder();
  const [stage, setStage] = useState<Stage>({ name: 'setup' });
  const [count, setCount] = useState(20);
  const [moduleIds, setModuleIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<FeedbackMode>('end');
  const [pending, setPending] = useState(() => {
    const r = restoreQuiz(quizStorage.load('errors'), catalog.questionsById, Date.now());
    const sessionId = r?.meta.sessionId;
    return r && typeof sessionId === 'string' ? { quiz: r.quiz, sessionId } : null;
  });

  const modules = catalog.modules.filter((m) => entries.some((e) => e.moduleId === m.id));
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.moduleId, (counts.get(e.moduleId) ?? 0) + 1);
  const available = entries.filter(
    (e) => !moduleIds.length || moduleIds.includes(e.moduleId),
  ).length;

  async function start() {
    const items = buildErrorsExam(entries, catalog.questionsById, {
      count,
      moduleIds,
      shuffleOptions: true,
    });
    const session = await startSession(db, {
      mode: 'errors',
      profileId: exam.id,
      questionIds: items.map((i) => i.question.id),
      config: { count, moduleIds, feedback },
    });
    quizStorage.clear('errors');
    setPending(null);
    setStage({ name: 'running', session, items, feedback });
  }

  if (stage.name === 'running') {
    const { session } = stage;
    return (
      <QuizRunner
        title="Examen de errores"
        items={stage.items}
        feedback={stage.feedback}
        initialState={stage.initialState}
        recordedIndexes={stage.recordedIndexes}
        onStateChange={(state) =>
          quizStorage.save(
            'errors',
            serializeQuiz('errors', { sessionId: session.id }, state, Date.now()),
          )
        }
        onAnswer={(item, answer) => recorder.onAnswer(session, item, answer)}
        onFinish={async (state) => {
          quizStorage.clear('errors');
          setPending(null);
          const results = await recorder.flush(session, state);
          await finishSession(db, session.id, summarize(state));
          setStage({ name: 'done', state, results });
        }}
      />
    );
  }

  if (stage.name === 'done')
    return <ErrorsExamResult {...stage} onAgain={() => setStage({ name: 'setup' })} />;

  if (entries.length === 0)
    return (
      <div className="space-y-4">
        <h1 className="page-title">Examen de errores</h1>
        <p className="card">No tienes preguntas falladas.</p>
        <Link to="/practica" className="btn">
          Ir a la práctica
        </Link>
      </div>
    );

  const effective = Math.min(count, available);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      <h1 className="page-title">Examen de errores</h1>
      {pending && (
        <ResumeBanner
          what="examen de errores"
          quiz={pending.quiz}
          onResume={async () => {
            // Answers already stored for this session; any other committed answer is stored again.
            const stored = new Set(
              (await db.answers.where('sessionId').equals(pending.sessionId).toArray()).map(
                (a) => a.questionId,
              ),
            );
            const recordedIndexes = pending.quiz.items.flatMap((it, i) =>
              stored.has(it.question.id) ? [i] : [],
            );
            setStage({
              name: 'running',
              recordedIndexes,
              session: {
                id: pending.sessionId,
                mode: 'errors',
                profileId: exam.id,
                startedAt: '',
                questionIds: pending.quiz.items.map((i) => i.question.id),
                config: {},
              },
              items: pending.quiz.items,
              feedback: pending.quiz.feedback,
              initialState: pending.quiz,
            });
          }}
          onDiscard={() => {
            quizStorage.clear('errors');
            setPending(null);
          }}
        />
      )}
      <p className="muted">
        Solo preguntas de tu lista de falladas ({entries.length}), en orden aleatorio y con las
        opciones barajadas. Una pregunta sale de la lista al acertarla {settings.errorsExitStreak}{' '}
        {settings.errorsExitStreak === 1 ? 'vez' : 'veces seguidas'} en este examen; si la fallas,
        su racha vuelve a 0.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card space-y-1">
          <label className="label" htmlFor="e-count">
            Número de preguntas
          </label>
          <input
            id="e-count"
            type="number"
            min={1}
            className="input w-24"
            value={count}
            onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
          />
          <p className="muted">{available} disponibles</p>
        </div>
        <fieldset className="card space-y-1">
          <legend className="label">Corrección</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" checked={feedback === 'end'} onChange={() => setFeedback('end')} />
            Al final
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              checked={feedback === 'immediate'}
              onChange={() => setFeedback('immediate')}
            />
            Inmediata, después de cada pregunta
          </label>
        </fieldset>
      </div>
      <ModuleChecklist
        modules={modules}
        selected={moduleIds}
        onChange={setModuleIds}
        counts={counts}
        legend="Filtrar por módulos (opcional)"
        hint="Sin ninguno marcado se usan todos."
      />
      <button type="submit" className="btn btn-primary" disabled={effective === 0}>
        Empezar ({effective} preguntas)
      </button>
    </form>
  );
}

function ErrorsExamResult({
  state,
  onAgain,
}: {
  state: QuizState;
  results: RecordResult[];
  onAgain: () => void;
}) {
  const s = summarize(state);
  const grade = s.total ? Math.round((s.correct / s.total) * 100) / 10 : 0;
  const settings = useSettings();
  // Undefined while loading, so no outcome is shown from an empty list by mistake.
  const failedList = useLiveQuery(() => db.failed.toArray(), []);
  const answers = state.items.map((item, i) => {
    const a = state.answers[i];
    const chosen = a?.chosen ?? null;
    return {
      questionId: item.question.id,
      chosen,
      correct: chosen !== null && chosen === item.question.correct,
    };
  });
  const outcomes = failedList
    ? errorsExamOutcomes(answers, new Map(failedList.map((e) => [e.questionId, e])))
    : null;
  const removed = outcomes?.filter((o) => o.kind === 'removed').length ?? 0;
  const remainingCount = outcomes ? outcomes.length - removed : 0;

  return (
    <div className="space-y-4">
      <h1 className="page-title">Resultado del examen de errores</h1>
      <ResultSummary
        stats={[
          {
            label: 'Nota sobre 10',
            value: grade.toLocaleString('es-ES', {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
          },
          { label: 'Aciertos', value: s.correct, tone: 'success' },
          { label: 'Fallos', value: s.wrong, tone: 'danger' },
          { label: 'En blanco', value: s.blank },
        ]}
      />
      <section className="card space-y-3">
        <h2 className="section-title">Cómo queda cada pregunta</h2>
        <p className="muted">
          {removed} {removed === 1 ? 'ha salido' : 'han salido'} de la lista y {remainingCount}{' '}
          {remainingCount === 1 ? 'sigue' : 'siguen'} en ella. Para salir hay que acertar una
          pregunta {settings.errorsExitStreak}{' '}
          {settings.errorsExitStreak === 1 ? 'vez' : 'veces seguidas'} en este examen.
        </p>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {outcomes?.map((o, i) => {
            const q = state.items[i]!.question;
            const outcome =
              o.kind === 'removed'
                ? { text: 'Sale de la lista', cls: 'badge-success' }
                : o.kind === 'streak'
                  ? {
                      text: `Acertada · ${o.streak} de ${settings.errorsExitStreak}`,
                      cls: 'badge-brand',
                    }
                  : o.kind === 'blank'
                    ? { text: 'En blanco', cls: '' }
                    : { text: 'Fallada · racha a 0', cls: 'badge-danger' };
            return (
              <li key={q.id} className="flex items-start gap-3 py-2.5 text-sm">
                <span className="flex-1">
                  <InlineMarkdown>{q.stem.split('\n')[0]!}</InlineMarkdown>
                </span>
                <span className={`badge ${outcome.cls}`}>{outcome.text}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={onAgain}>
          Otro examen de errores
        </button>
        <Link to="/falladas" className="btn">
          Ver la lista de falladas
        </Link>
      </div>
      <h2 className="section-title">Revisión</h2>
      <QuizReview state={state} />
    </div>
  );
}
