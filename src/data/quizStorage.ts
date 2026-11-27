import { browserStorage } from './browserStorage';
import type { SavedQuiz } from '../domain/quizPersistence';

/** Quizzes in progress, one per kind ("mock", "errors"), kept in this browser. */
export const quizStorage = {
  save: (kind: string, data: SavedQuiz) => browserStorage.set(`quiz:${kind}`, data),
  load: (kind: string): unknown => browserStorage.get(`quiz:${kind}`),
  clear: (kind: string) => browserStorage.remove(`quiz:${kind}`),
};
