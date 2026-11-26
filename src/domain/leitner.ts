import type { Confidence } from './quizSession';

/** Leitner system with 5 boxes. Interval in days after a correct answer lands in the box. */
export const LEITNER_INTERVALS = [1, 2, 4, 8, 16] as const;
export const LEITNER_BOXES = LEITNER_INTERVALS.length;

export interface LeitnerCard {
  questionId: string;
  moduleId: string;
  /** 1..5 */
  box: number;
  /** ISO timestamp from which the card is due. */
  dueAt: string;
  lastReviewedAt?: string;
}

export interface LeitnerAnswer {
  question: { id: string; moduleId: string };
  chosen: number | null;
  correct: boolean;
  confidence: Confidence;
  /** True when answering inside a spaced-repetition session. */
  inReview: boolean;
}

const DAY = 86_400_000;

/** Start of the local day `days` after `now`. */
export function startOfDayPlus(now: Date, days: number): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Transition of a card after one answer. Returns null when the card leaves the
 * system (graduates from the last box) or never enters it.
 *
 * - Wrong, blank, "dudo" or "a ciegas": back to box 1, due tomorrow. This is how
 *   questions enter the system from any mode.
 * - Correct and "seguro" inside a review session: one box up; from the last box
 *   the card graduates.
 * - Correct and "seguro" outside a review session: no change.
 */
export function applyLeitner(
  card: LeitnerCard | undefined,
  answer: LeitnerAnswer,
  now: Date,
): LeitnerCard | null {
  const weak = !answer.correct || answer.chosen === null || answer.confidence !== 'sure';
  if (weak) {
    return {
      questionId: answer.question.id,
      moduleId: answer.question.moduleId,
      box: 1,
      dueAt: startOfDayPlus(now, LEITNER_INTERVALS[0]).toISOString(),
      lastReviewedAt: answer.inReview ? now.toISOString() : card?.lastReviewedAt,
    };
  }
  if (!card) return null;
  if (!answer.inReview) return card;
  if (card.box >= LEITNER_BOXES) return null;
  const box = card.box + 1;
  return {
    ...card,
    box,
    dueAt: startOfDayPlus(now, LEITNER_INTERVALS[box - 1]!).toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}

/** Cards due today or earlier, lowest box first. */
export function dueCards(cards: readonly LeitnerCard[], now: Date): LeitnerCard[] {
  const limit = startOfDayPlus(now, 1).getTime();
  return cards
    .filter((c) => new Date(c.dueAt).getTime() < limit)
    .sort((a, b) => a.box - b.box || a.dueAt.localeCompare(b.dueAt));
}

export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);
