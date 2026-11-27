import { useState } from 'react';
import { restoreQuiz, serializeQuiz } from '../../domain/quizPersistence';
import { quizStorage } from '../../data/quizStorage';
import { ResumeBanner } from '../../components/ResumeBanner';
import { MockConfigSchema } from '../../data/settings';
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
      initialState?: QuizState;
    }
  | { name: 'done'; state: QuizState; config: MockConfig };

export function MockPage() {
  const catalog = useCatalog();
  const { exam, priorityOverrides } = useActiveProfile();
  const recorder = useAnswerRecorder();
  const [stage, setStage] = useState<Stage>({ name: 'setup' });
  const { testMaxPoints, testMinPoints } = exam.scoring;
  // An interrupted mock exam (reload, closed tab…) saved in this browser.
  const [pending, setPending] = useState(() => {
    const now = Date.now();
    const r = restoreQuiz(quizStorage.load('mock'), catalog.questionsById, now);
    const config = MockConfigSchema.safeParse(r?.meta.config);
    const sessionId = r?.meta.sessionId;
    const deadline = r?.meta.deadline;
    if (!r || !config.success || typeof sessionId !== 'string' || typeof deadline !== 'number')
      return null;
    return { quiz: r.quiz, config: config.data, sessionId, deadline, msLeft: deadline - now };
  });

  async function start(config: MockConfig) {
    quizStorage.clear('mock');
    setPending(null);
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

  if (stage.name === 'setup')
    return (
      <div className="space-y-4">
        {pending && (
          <ResumeBanner
            what="simulacro"
            quiz={pending.quiz}
            msLeft={pending.msLeft}
            onResume={() =>
              setStage({
                name: 'running',
                session: {
                  id: pending.sessionId,
                  mode: 'mock',
                  profileId: exam.id,
                  startedAt: '',
                  questionIds: pending.quiz.items.map((i) => i.question.id),
                  config: pending.config,
                },
                items: pending.quiz.items,
                config: pending.config,
                deadline: pending.deadline,
                initialState: pending.quiz,
              })
            }
            onDiscard={() => {
              quizStorage.clear('mock');
              setPending(null);
            }}
          />
        )}
        <MockSetup onStart={(c) => void start(c)} />
      </div>
    );

  if (stage.name === 'running') {
    const { session, config } = stage;
    return (
      <QuizRunner
        title="Simulacro"
        items={stage.items}
        feedback="end"
        deadline={stage.deadline}
        initialState={stage.initialState}
        onStateChange={(state) =>
          quizStorage.save(
            'mock',
            serializeQuiz(
              'mock',
              { sessionId: session.id, config, deadline: stage.deadline },
              state,
              Date.now(),
            ),
          )
        }
        onFinish={async (state) => {
          quizStorage.clear('mock');
          setPending(null);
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
