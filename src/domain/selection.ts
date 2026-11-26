import type { Question, QuestionStatus } from '../schemas/content';
import { sample, type Rng, defaultRng } from './random';

export interface QuestionFilter {
  /** Empty means all modules. */
  moduleIds?: string[];
  /** Keys "moduleId/topicId". Empty means all topics of the selected modules. */
  topicKeys?: string[];
  difficulties?: (1 | 2 | 3)[];
  statuses?: QuestionStatus[];
}

export const topicKey = (moduleId: string, topicId: string) => `${moduleId}/${topicId}`;

export function filterQuestions(
  questions: readonly Question[],
  filter: QuestionFilter,
): Question[] {
  const modules = filter.moduleIds?.length ? new Set(filter.moduleIds) : null;
  const topics = filter.topicKeys?.length ? new Set(filter.topicKeys) : null;
  const difficulties = filter.difficulties?.length ? new Set(filter.difficulties) : null;
  const statuses = filter.statuses?.length ? new Set(filter.statuses) : null;
  return questions.filter(
    (q) =>
      (!modules || modules.has(q.moduleId)) &&
      (!topics || topics.has(topicKey(q.moduleId, q.topicId))) &&
      (!difficulties || difficulties.has(q.difficulty)) &&
      (!statuses || statuses.has(q.status)),
  );
}

/** Random subset without repetitions. `count` larger than the pool returns the whole pool shuffled. */
export function pickQuestions(
  pool: readonly Question[],
  count: number,
  rng: Rng = defaultRng,
): Question[] {
  return sample(pool, Math.min(count, pool.length), rng);
}
