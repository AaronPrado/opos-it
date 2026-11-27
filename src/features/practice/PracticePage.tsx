import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCatalog } from '../../hooks/useCatalog';
import { filterQuestions, pickQuestions } from '../../domain/selection';
import { presentQuestion, type PresentedQuestion } from '../../domain/presentation';
import { summarize, type QuizState } from '../../domain/quizSession';
import { QuizRunner } from '../../components/QuizRunner';
import { QuizReview } from '../../components/QuizReview';
import { ResultSummary } from '../../components/ResultSummary';
import { db, type SessionRecord } from '../../data/db';
import { finishSession, recordAnswer, startSession } from '../../data/progress';
import { useActiveProfile } from '../../hooks/useSettings';
import { PracticeSetup, type PracticeConfig } from './PracticeSetup';

type Stage =
  | { name: 'setup' }
  | { name: 'running'; session: SessionRecord; items: PresentedQuestion[] }
  | { name: 'done'; state: QuizState };

export function PracticePage() {
  const catalog = useCatalog();
  const [params] = useSearchParams();
  const { exam, settings } = useActiveProfile();
  const [stage, setStage] = useState<Stage>({ name: 'setup' });
  const [lastConfig, setLastConfig] = useState<PracticeConfig | null>(null);

  async function start(config: PracticeConfig) {
    setLastConfig(config);
    const pool = filterQuestions(catalog.questions, config.filter);
    const items = pickQuestions(pool, config.count).map((q) =>
      presentQuestion(q, { shuffleOptions: settings.shuffleOptions }),
    );
    const session = await startSession(db, {
      mode: 'practice',
      profileId: exam.id,
      questionIds: items.map((i) => i.question.id),
      config: { ...config },
    });
    setStage({ name: 'running', session, items });
  }

  if (stage.name === 'setup')
    return (
      <PracticeSetup
        initialModule={params.get('modulo') ?? undefined}
        initialTopic={params.get('tema') ?? undefined}
        onStart={start}
      />
    );

  if (stage.name === 'running') {
    const { session } = stage;
    return (
      <QuizRunner
        title="Práctica"
        items={stage.items}
        feedback="immediate"
        onAnswer={(item, answer) => void recordAnswer(db, session, item.question, answer)}
        onFinish={(state) => {
          const s = summarize(state);
          void finishSession(db, session.id, s);
          setStage({ name: 'done', state });
        }}
      />
    );
  }

  const s = summarize(stage.state);
  return (
    <div className="space-y-4">
      <h1 className="page-title">Resultado de la práctica</h1>
      <ResultSummary
        stats={[
          { label: 'Aciertos', value: s.correct, tone: 'success' },
          { label: 'Fallos', value: s.wrong, tone: 'danger' },
          { label: 'En blanco', value: s.blank },
          {
            label: 'Tiempo por pregunta',
            value: `${s.total ? Math.round(s.totalMs / s.total / 1000) : 0} s`,
          },
        ]}
      />
      <div className="flex flex-wrap gap-2">
        {lastConfig && (
          <button type="button" className="btn btn-primary" onClick={() => void start(lastConfig)}>
            Repetir con la misma configuración
          </button>
        )}
        <button type="button" className="btn" onClick={() => setStage({ name: 'setup' })}>
          Cambiar la configuración
        </button>
      </div>
      <h2 className="section-title">Revisión</h2>
      <QuizReview state={stage.state} />
    </div>
  );
}
