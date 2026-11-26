import type { Question } from '../schemas/content';
import type { ItemAnswer } from '../domain/quizSession';
import type { AnswerRecord, OposDb, SessionRecord, StudyMode } from './db';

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

/**
 * Single entry point for storing an answer from any mode. Later phases hook the
 * failed-questions list and spaced repetition here.
 */
export async function recordAnswer(
  db: OposDb,
  session: Pick<SessionRecord, 'id' | 'mode'>,
  question: Question,
  answer: ItemAnswer,
  now = new Date(),
): Promise<AnswerRecord> {
  const record: AnswerRecord = {
    sessionId: session.id,
    questionId: question.id,
    moduleId: question.moduleId,
    topicId: question.topicId,
    mode: session.mode,
    chosen: answer.chosen,
    correct: answer.chosen !== null && answer.chosen === question.correct,
    confidence: answer.confidence,
    ms: answer.ms,
    at: now.toISOString(),
  };
  record.id = await db.answers.add(record);
  return record;
}

export async function finishSession(
  db: OposDb,
  sessionId: string,
  summary: NonNullable<SessionRecord['summary']>,
  now = new Date(),
): Promise<void> {
  await db.sessions.update(sessionId, { finishedAt: now.toISOString(), summary });
}

export async function resetProgress(db: OposDb): Promise<void> {
  await db.transaction('rw', db.answers, db.sessions, async () => {
    await db.answers.clear();
    await db.sessions.clear();
  });
}
