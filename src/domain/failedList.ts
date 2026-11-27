import type { Question } from '../schemas/content';
import { presentQuestion, type PresentedQuestion } from './presentation';
import { shuffle, type Rng, defaultRng } from './random';

export interface FailedEntry {
  questionId: string;
  moduleId: string;
  topicId: string;
  failCount: number;
  /** ISO timestamps. */
  firstFailedAt: string;
  lastFailedAt: string;
  /** Consecutive correct answers in the errors exam. */
  correctStreak: number;
}

export interface FailedRules {
  /** Blank answers count as a failure. Default false. */
  blankCountsAsFail: boolean;
  /** Consecutive correct answers in the errors exam needed to leave the list. Default 2. */
  exitStreak: number;
}

export type FailedEvent = 'added' | 'incremented' | 'streak' | 'removed' | 'none';

export interface AnswerOutcome {
  question: Pick<Question, 'id' | 'moduleId' | 'topicId'>;
  /** Original option index or null when blank. */
  chosen: number | null;
  correct: boolean;
  /** True when the answer comes from the errors exam. */
  inErrorsExam: boolean;
}

/**
 * Pure transition of a failed-list entry after one answer.
 * Returns the new entry (null = not in the list) and what happened.
 */
export function applyAnswer(
  entry: FailedEntry | undefined,
  outcome: AnswerOutcome,
  rules: FailedRules,
  now: Date,
): { entry: FailedEntry | null; event: FailedEvent } {
  const blank = outcome.chosen === null;
  const failed = blank ? rules.blankCountsAsFail : !outcome.correct;
  const at = now.toISOString();

  if (failed) {
    if (entry) {
      return {
        entry: { ...entry, failCount: entry.failCount + 1, lastFailedAt: at, correctStreak: 0 },
        event: 'incremented',
      };
    }
    return {
      entry: {
        questionId: outcome.question.id,
        moduleId: outcome.question.moduleId,
        topicId: outcome.question.topicId,
        failCount: 1,
        firstFailedAt: at,
        lastFailedAt: at,
        correctStreak: 0,
      },
      event: 'added',
    };
  }

  if (!entry) return { entry: null, event: 'none' };
  // Only correct answers in the errors exam count towards leaving the list.
  // A blank that does not count as a failure leaves the entry untouched.
  if (blank || !outcome.inErrorsExam) return { entry, event: 'none' };
  const streak = entry.correctStreak + 1;
  if (streak >= rules.exitStreak) return { entry: null, event: 'removed' };
  return { entry: { ...entry, correctStreak: streak }, event: 'streak' };
}

export interface ErrorsExamOptions {
  count: number;
  /** Empty = all modules. */
  moduleIds?: string[];
  shuffleOptions?: boolean;
}

/**
 * Builds an errors exam: only questions in the failed list, in random order,
 * without repetitions and with options shuffled.
 */
export function buildErrorsExam(
  entries: readonly FailedEntry[],
  questionsById: ReadonlyMap<string, Question>,
  options: ErrorsExamOptions,
  rng: Rng = defaultRng,
): PresentedQuestion[] {
  const modules = options.moduleIds?.length ? new Set(options.moduleIds) : null;
  const ids = [...new Set(entries.map((e) => e.questionId))];
  const pool = ids
    .map((id) => questionsById.get(id))
    .filter(
      (q): q is Question =>
        !!q && q.status !== 'discarded' && (!modules || modules.has(q.moduleId)),
    );
  return shuffle(pool, rng)
    .slice(0, Math.max(0, options.count))
    .map((q) => presentQuestion(q, { shuffleOptions: options.shuffleOptions ?? true }, rng));
}

export type FailedSort = 'count' | 'date';

export function sortFailed(entries: readonly FailedEntry[], by: FailedSort): FailedEntry[] {
  return entries
    .slice()
    .sort((a, b) =>
      by === 'count'
        ? b.failCount - a.failCount || b.lastFailedAt.localeCompare(a.lastFailedAt)
        : b.lastFailedAt.localeCompare(a.lastFailedAt),
    );
}

export type ExamOutcome =
  { kind: 'removed' } | { kind: 'streak'; streak: number } | { kind: 'failed' } | { kind: 'blank' };

/**
 * Outcome of each question of an errors exam, derived from the final state of the failed
 * list (so it is complete even if the exam was resumed after a reload).
 */
export function errorsExamOutcomes(
  answers: readonly { questionId: string; chosen: number | null; correct: boolean }[],
  failed: ReadonlyMap<string, FailedEntry>,
): ExamOutcome[] {
  return answers.map((a) => {
    const entry = failed.get(a.questionId);
    if (!entry) return { kind: 'removed' };
    if (a.chosen === null) return { kind: 'blank' };
    if (a.correct && entry.correctStreak > 0)
      return { kind: 'streak', streak: entry.correctStreak };
    return { kind: 'failed' };
  });
}
