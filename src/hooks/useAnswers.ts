import { useLiveQuery } from 'dexie-react-hooks';
import { db, type AnswerRecord } from '../data/db';

const EMPTY: AnswerRecord[] = [];

export function useAnswers(): AnswerRecord[] {
  return useLiveQuery(() => db.answers.toArray(), [], EMPTY);
}
