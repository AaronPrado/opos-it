import { useRef } from 'react';
import { db, type SessionRecord } from '../data/db';
import { recordAnswer, recordAnswers, type RecordResult } from '../data/progress';
import type { PresentedQuestion } from '../domain/presentation';
import type { ItemAnswer, QuizState } from '../domain/quizSession';

/**
 * Stores answers through recordAnswer. In immediate mode each answer is saved as soon as
 * it is committed; `flush` waits for those writes and, in "end" mode, saves all answers.
 */
export function useAnswerRecorder() {
  const pending = useRef<Promise<RecordResult>[]>([]);

  return {
    onAnswer(
      session: Pick<SessionRecord, 'id' | 'mode'>,
      item: PresentedQuestion,
      answer: ItemAnswer,
    ) {
      pending.current.push(recordAnswer(db, session, item.question, answer));
    },
    async flush(
      session: Pick<SessionRecord, 'id' | 'mode'>,
      state: QuizState,
    ): Promise<RecordResult[]> {
      if (state.feedback === 'end') {
        return recordAnswers(
          db,
          session,
          state.items.map((item, i) => ({ question: item.question, answer: state.answers[i]! })),
        );
      }
      const results = await Promise.all(pending.current);
      pending.current = [];
      return results;
    },
  };
}
