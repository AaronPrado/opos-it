import { QuestionSchema, type Question } from '../schemas/content';
import type { ReviewRecord } from '../content/overlay';

/** Row of public.question_reviews. */
export interface RemoteReview {
  question_id: string;
  status: ReviewRecord['status'];
  reviewer: string;
  note: string | null;
  reviewed_at: string;
}

/** Row of public.imported_questions. */
export interface RemoteQuestion {
  id: string;
  module_id: string;
  data: unknown;
}

export const toRemoteReview = (r: ReviewRecord): RemoteReview => ({
  question_id: r.questionId,
  status: r.status,
  reviewer: r.by,
  note: r.note ?? null,
  reviewed_at: r.at,
});

export const fromRemoteReview = (r: RemoteReview): ReviewRecord => ({
  questionId: r.question_id,
  status: r.status,
  by: r.reviewer,
  at: new Date(r.reviewed_at).toISOString(),
  ...(r.note ? { note: r.note } : {}),
});

const reviewKey = (r: ReviewRecord) => `${r.questionId}|${new Date(r.at).toISOString()}|${r.by}`;

/** Remote reviews that are not stored locally yet. */
export function missingReviews(
  local: readonly ReviewRecord[],
  remote: readonly RemoteReview[],
): ReviewRecord[] {
  const have = new Set(local.map(reviewKey));
  return remote.map(fromRemoteReview).filter((r) => !have.has(reviewKey(r)));
}

/** Remote questions that are valid and unknown locally. Invalid rows are reported, not imported. */
export function missingQuestions(
  knownIds: ReadonlySet<string>,
  remote: readonly RemoteQuestion[],
): { questions: Question[]; invalid: string[] } {
  const questions: Question[] = [];
  const invalid: string[] = [];
  for (const row of remote) {
    if (knownIds.has(row.id)) continue;
    const parsed = QuestionSchema.safeParse(row.data);
    if (parsed.success && parsed.data.id === row.id) questions.push(parsed.data);
    else invalid.push(row.id);
  }
  return { questions, invalid };
}
