import { describe, expect, it } from 'vitest';
import {
  applyLeitner,
  dueCards,
  startOfDayPlus,
  LEITNER_INTERVALS,
  type LeitnerCard,
} from './leitner';

const question = { id: 'si-001', moduleId: 'si' };
const now = new Date(2026, 11, 1, 18, 30);
const answer = (over: Partial<Parameters<typeof applyLeitner>[1]> = {}) => ({
  question,
  chosen: 0,
  correct: true,
  confidence: 'sure' as const,
  inReview: true,
  ...over,
});

describe('applyLeitner', () => {
  it('a wrong answer in any mode puts the question in box 1, due tomorrow', () => {
    const c = applyLeitner(undefined, answer({ correct: false, chosen: 2, inReview: false }), now)!;
    expect(c.box).toBe(1);
    expect(c.dueAt).toBe(startOfDayPlus(now, 1).toISOString());
  });

  it('a correct answer marked "dudo" also enters the system', () => {
    expect(
      applyLeitner(undefined, answer({ confidence: 'doubt', inReview: false }), now)?.box,
    ).toBe(1);
    expect(
      applyLeitner(undefined, answer({ confidence: 'guess', inReview: false }), now)?.box,
    ).toBe(1);
  });

  it('blank answers enter the system', () => {
    expect(
      applyLeitner(undefined, answer({ chosen: null, correct: false, inReview: false }), now)?.box,
    ).toBe(1);
  });

  it('a sure correct answer outside review does nothing', () => {
    expect(applyLeitner(undefined, answer({ inReview: false }), now)).toBeNull();
    const card: LeitnerCard = { questionId: 'si-001', moduleId: 'si', box: 2, dueAt: 'x' };
    expect(applyLeitner(card, answer({ inReview: false }), now)).toBe(card);
  });

  it('moves up one box per sure correct answer in review, with growing intervals', () => {
    let card = applyLeitner(undefined, answer({ correct: false, chosen: 1 }), now)!;
    for (let box = 2; box <= 5; box++) {
      card = applyLeitner(card, answer(), now)!;
      expect(card.box).toBe(box);
      expect(card.dueAt).toBe(startOfDayPlus(now, LEITNER_INTERVALS[box - 1]!).toISOString());
    }
    expect(applyLeitner(card, answer(), now)).toBeNull();
  });

  it('a failure in review sends the card back to box 1', () => {
    const card: LeitnerCard = { questionId: 'si-001', moduleId: 'si', box: 4, dueAt: 'x' };
    expect(applyLeitner(card, answer({ correct: false, chosen: 1 }), now)?.box).toBe(1);
  });
});

describe('dueCards', () => {
  it('returns cards due until the end of today, lowest box first', () => {
    const cards: LeitnerCard[] = [
      { questionId: 'a', moduleId: 'si', box: 3, dueAt: startOfDayPlus(now, 0).toISOString() },
      { questionId: 'b', moduleId: 'si', box: 1, dueAt: new Date(2026, 10, 20).toISOString() },
      { questionId: 'c', moduleId: 'si', box: 1, dueAt: startOfDayPlus(now, 1).toISOString() },
    ];
    expect(dueCards(cards, now).map((c) => c.questionId)).toEqual(['b', 'a']);
  });
});
