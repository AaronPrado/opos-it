import { useState } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { profileModules } from '../../content/catalog';
import { buildMock } from '../../domain/mock';
import type { PresentedQuestion } from '../../domain/presentation';
import { summarize, type QuizState } from '../../domain/quizSession';
import { computeScore, toScoredItems } from '../../domain/scoring';
import { QuizRunner } from '../../components/QuizRunner';
import { db, type SessionRecord } from '../../data/db';
import { finishSession, startSession } from '../../data/progress';
import type { MockConfig } from '../../data/settings';
import { saveSettings, useActiveProfile } from '../../hooks/useSettings';
import { useAnswerRecorder } from '../../hooks/useAnswerRecorder';
import { MockSetup } from './MockSetup';
import { MockResult } from './MockResult';

type Stage =
  | { name: 'setup' }
  | {
      name: 'running';
      session: SessionRecord;
      items: PresentedQuestion[];
      config: MockConfig;
      deadline: number;
    }
  | { name: 'done'; state: QuizState; config: MockConfig };

export function MockPage() {
  const catalog = useCatalog();
  const { exam, priorityOverrides } = useActiveProfile();
  const recorder = useAnswerRecorder();
  const [stage, setStage] = useState<Stage>({ name: 'setup' });
  const { testMaxPoints, testMinPoints } = exam.scoring;

  async function start(config: MockConfig) {
    await saveSettings((s) => ({ ...s, mockConfigs: { ...s.mockConfigs, [exam.id]: config } }));
    const weights = profileModules(catalog, exam, priorityOverrides).map((m) => ({
      moduleId: m.module.id,
      weight: m.weight,
    }));
    const items = buildMock(catalog.questions, weights, config);
    const session = await startSession(db, {
      mode: 'mock',
      profileId: exam.id,
      questionIds: items.map((i) => i.question.id),
      config: { ...config },
    });
    setStage({
      name: 'running',
      session,
      items,
      config,
      deadline: Date.now() + config.minutes * 60_000,
    });
  }

  if (stage.name === 'setup') return <MockSetup onStart={(c) => void start(c)} />;

  if (stage.name === 'running') {
    const { session, config } = stage;
    return (
      <QuizRunner
        title="Simulacro"
        items={stage.items}
        feedback="end"
        deadline={stage.deadline}
        onFinish={async (state) => {
          await recorder.flush(session, state);
          const score = computeScore(toScoredItems(state), config.penalty, testMaxPoints);
          await finishSession(db, session.id, {
            ...summarize(state),
            score10: score.score10,
            scaled: score.scaled,
            maxPoints: testMaxPoints,
          });
          setStage({ name: 'done', state, config });
        }}
      />
    );
  }

  return (
    <MockResult
      state={stage.state}
      penalty={stage.config.penalty}
      maxPoints={testMaxPoints}
      minPoints={testMinPoints}
      onAgain={() => setStage({ name: 'setup' })}
    />
  );
}
