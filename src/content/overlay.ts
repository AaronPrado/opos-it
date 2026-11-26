import type { Catalog } from './catalog';
import type { Question, QuestionStatus } from '../schemas/content';

/** A human review of a question, stored locally and optionally synced. */
export interface ReviewRecord {
  questionId: string;
  status: QuestionStatus;
  by: string;
  /** ISO timestamp. */
  at: string;
  note?: string;
}

/** Latest review per question. */
export function latestReviews(reviews: readonly ReviewRecord[]): Map<string, ReviewRecord> {
  const map = new Map<string, ReviewRecord>();
  for (const r of reviews) {
    const prev = map.get(r.questionId);
    if (!prev || prev.at < r.at) map.set(r.questionId, r);
  }
  return map;
}

/**
 * Catalog seen by the app: repository questions plus imported ones, with the
 * latest review applied on top of the status stored in the content files.
 * Imported questions never replace repository questions with the same id.
 */
export function mergeCatalog(
  base: Catalog,
  imported: readonly Question[],
  reviews: readonly ReviewRecord[],
): Catalog {
  const latest = latestReviews(reviews);
  const extra = imported.filter((q) => !base.questionsById.has(q.id));
  const questions = [...base.questions, ...extra].map((q) => {
    const r = latest.get(q.id);
    if (!r) return q;
    return { ...q, status: r.status, review: { by: r.by, at: r.at, note: r.note } };
  });
  return { ...base, questions, questionsById: new Map(questions.map((q) => [q.id, q])) };
}
