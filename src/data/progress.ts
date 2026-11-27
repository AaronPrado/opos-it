import type { Question } from '../schemas/content';
import type { ItemAnswer } from '../domain/quizSession';
import { applyAnswer, type FailedEvent } from '../domain/failedList';
import { applyLeitner } from '../domain/leitner';
import type { AnswerRecord, OposDb, SessionRecord, StudyMode } from './db';
import { loadSettings } from './settings';

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export async function startSession(
  db: OposDb,
  data: {
    mode: StudyMode;
    profileId: string;
    questionIds: string[];
    config: Record<string, unknown>;
  },
  now = new Date(),
): Promise<SessionRecord> {
  const session: SessionRecord = { id: newId(), startedAt: now.toISOString(), ...data };
  await db.sessions.add(session);
  return session;
}

export interface RecordResult {
  record: AnswerRecord;
  failedEvent: FailedEvent;
}

/**
 * Single entry point for storing an answer from any mode. In the same
 * transaction it updates the failed-questions list and the Leitner boxes.
 */
type Rules = { blankCountsAsFail: boolean; errorsExitStreak: number };

/** Stores one answer and updates the failed list and Leitner card. Must run inside a transaction. */
async function storeAnswer(
  db: OposDb,
  rules: Rules,
  session: Pick<SessionRecord, 'id' | 'mode'>,
  question: Question,
  answer: ItemAnswer,
  now: Date,
): Promise<RecordResult> {
  const correct = answer.chosen !== null && answer.chosen === question.correct;
  const record: AnswerRecord = {
    sessionId: session.id,
    questionId: question.id,
    moduleId: question.moduleId,
    topicId: question.topicId,
    mode: session.mode,
    chosen: answer.chosen,
    correct,
    confidence: answer.confidence,
    ms: answer.ms,
    at: now.toISOString(),
  };
  record.id = await db.answers.add(record);

  const failed = applyAnswer(
    await db.failed.get(question.id),
    { question, chosen: answer.chosen, correct, inErrorsExam: session.mode === 'errors' },
    { blankCountsAsFail: rules.blankCountsAsFail, exitStreak: rules.errorsExitStreak },
    now,
  );
  if (failed.entry) await db.failed.put(failed.entry);
  else if (failed.event === 'removed') await db.failed.delete(question.id);

  const card = applyLeitner(
    await db.leitner.get(question.id),
    {
      question,
      chosen: answer.chosen,
      correct,
      confidence: answer.confidence,
      inReview: session.mode === 'review',
    },
    now,
  );
  if (card) await db.leitner.put(card);
  else await db.leitner.delete(question.id);

  return { record, failedEvent: failed.event };
}

const answerTables = (db: OposDb) => [db.answers, db.failed, db.leitner, db.settings];

/**
 * Single entry point for storing an answer from any mode. In the same transaction it
 * updates the failed-questions list and the Leitner boxes.
 */
export async function recordAnswer(
  db: OposDb,
  session: Pick<SessionRecord, 'id' | 'mode'>,
  question: Question,
  answer: ItemAnswer,
  now = new Date(),
): Promise<RecordResult> {
  return db.transaction('rw', answerTables(db), async () =>
    storeAnswer(db, await loadSettings(db), session, question, answer, now),
  );
}

/**
 * Stores all the answers of a quiz in order (modes corrected at the end), in a single
 * transaction: either every answer is saved or none is.
 */
export async function recordAnswers(
  db: OposDb,
  session: Pick<SessionRecord, 'id' | 'mode'>,
  answers: { question: Question; answer: ItemAnswer }[],
  now = new Date(),
): Promise<RecordResult[]> {
  return db.transaction('rw', answerTables(db), async () => {
    const rules = await loadSettings(db);
    const results: RecordResult[] = [];
    for (const { question, answer } of answers)
      results.push(await storeAnswer(db, rules, session, question, answer, now));
    return results;
  });
}

export async function finishSession(
  db: OposDb,
  sessionId: string,
  summary: NonNullable<SessionRecord['summary']>,
  now = new Date(),
): Promise<void> {
  await db.sessions.update(sessionId, { finishedAt: now.toISOString(), summary });
}

export async function removeFailed(db: OposDb, questionId: string): Promise<void> {
  await db.failed.delete(questionId);
}

export async function recordExercise(
  db: OposDb,
  attempt: { kind: string; variant: string; seed: number; correct: boolean },
  now = new Date(),
): Promise<void> {
  await db.exercises.add({ ...attempt, at: now.toISOString() });
}

/** Deletes personal progress. Reviews and imported questions are content, so they are kept. */
export async function resetProgress(db: OposDb): Promise<void> {
  const tables = [db.answers, db.sessions, db.failed, db.leitner, db.exercises, db.paperAttempts];
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
  });
}
