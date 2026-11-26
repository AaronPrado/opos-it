import type { Question, QuestionStatus } from '../schemas/content';
import { distributeQuestions } from './distribution';
import { presentQuestion, type PresentedQuestion } from './presentation';
import { sample, shuffle, type Rng, defaultRng } from './random';

export interface MockModule {
  moduleId: string;
  weight: number;
}

export interface MockBuildConfig {
  questionCount: number;
  optionsPerQuestion: 3 | 4;
  moduleIds: string[];
  statuses: QuestionStatus[];
}

export function mockPools(
  questions: readonly Question[],
  config: Pick<MockBuildConfig, 'moduleIds' | 'statuses'>,
) {
  const statuses = new Set(config.statuses);
  const pools = new Map<string, Question[]>();
  for (const id of config.moduleIds) pools.set(id, []);
  for (const q of questions) if (statuses.has(q.status)) pools.get(q.moduleId)?.push(q);
  return pools;
}

/** How many questions each selected module contributes, following the profile weights. */
export function mockDistribution(
  questions: readonly Question[],
  modules: readonly MockModule[],
  config: Pick<MockBuildConfig, 'questionCount' | 'moduleIds' | 'statuses'>,
): Map<string, number> {
  const pools = mockPools(questions, config);
  return distributeQuestions(
    modules
      .filter((m) => pools.has(m.moduleId))
      .map((m) => ({
        moduleId: m.moduleId,
        weight: m.weight,
        available: pools.get(m.moduleId)!.length,
      })),
    config.questionCount,
  );
}

/** Builds a mock exam: weighted by module, no repetitions, shuffled questions and options. */
export function buildMock(
  questions: readonly Question[],
  modules: readonly MockModule[],
  config: MockBuildConfig,
  rng: Rng = defaultRng,
): PresentedQuestion[] {
  const pools = mockPools(questions, config);
  const distribution = mockDistribution(questions, modules, config);
  const picked = [...distribution].flatMap(([id, n]) => sample(pools.get(id) ?? [], n, rng));
  return shuffle(picked, rng).map((q) =>
    presentQuestion(q, { shuffleOptions: true, maxOptions: config.optionsPerQuestion }, rng),
  );
}
