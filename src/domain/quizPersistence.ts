import type { Question } from '../schemas/content';
import type { QuizState } from './quizSession';

/** JSON-friendly snapshot of a quiz in progress (questions referenced by id). */
export interface SavedQuiz {
  version: 1;
  kind: string;
  /** Mode-specific data needed to finish the quiz (config, session id, deadline…). */
  meta: Record<string, unknown>;
  items: { questionId: string; order: number[] }[];
  state: Omit<QuizState, 'items'>;
  savedAt: number;
}

export function serializeQuiz(
  kind: string,
  meta: Record<string, unknown>,
  state: QuizState,
  now: number,
): SavedQuiz {
  const { items, ...rest } = state;
  return {
    version: 1,
    kind,
    meta,
    items: items.map((i) => ({ questionId: i.question.id, order: i.order })),
    state: rest,
    savedAt: now,
  };
}

/**
 * Rebuilds a saved quiz. Returns null if it is finished, malformed, or refers to
 * questions that no longer exist (or whose options changed). Time away from the app
 * is not counted in the current question.
 */
export function restoreQuiz(
  saved: unknown,
  questionsById: ReadonlyMap<string, Question>,
  now: number,
): (SavedQuiz & { quiz: QuizState }) | null {
  if (!saved || typeof saved !== 'object') return null;
  const s = saved as SavedQuiz;
  if (s.version !== 1 || !Array.isArray(s.items) || !s.state || s.state.finished) return null;
  const items = [];
  for (const it of s.items) {
    const question = questionsById.get(it.questionId);
    if (
      !question ||
      !Array.isArray(it.order) ||
      it.order.some((o) => o < 0 || o >= question.options.length)
    )
      return null;
    items.push({ question, order: it.order });
  }
  if (items.length === 0 || s.state.answers.length !== items.length) return null;
  return { ...s, quiz: { ...s.state, items, itemStartedAt: now } };
}

const PREFIX = 'opos-it:quiz:';

/** Browser storage helpers. Storage can be unavailable (private mode): fail silently. */
export const quizStorage = {
  save(kind: string, data: SavedQuiz) {
    try {
      localStorage.setItem(PREFIX + kind, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  },
  load(kind: string): unknown {
    try {
      const raw = localStorage.getItem(PREFIX + kind);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  clear(kind: string) {
    try {
      localStorage.removeItem(PREFIX + kind);
    } catch {
      /* ignore */
    }
  },
};
