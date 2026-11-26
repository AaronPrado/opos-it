import { describe, expect, it } from 'vitest';
import { displayedCorrectIndex, presentQuestion } from './presentation';
import { makeQuestion } from '../test/factories';
import { mulberry32 } from './random';

describe('presentQuestion', () => {
  it('keeps the original order when not shuffling', () => {
    const p = presentQuestion(makeQuestion(), { shuffleOptions: false });
    expect(p.order).toEqual([0, 1, 2, 3]);
  });

  it('shuffles options and keeps track of the correct one', () => {
    const q = makeQuestion();
    const rng = mulberry32(11);
    for (let i = 0; i < 50; i++) {
      const p = presentQuestion(q, { shuffleOptions: true }, rng);
      expect(p.order.slice().sort()).toEqual([0, 1, 2, 3]);
      expect(p.order[displayedCorrectIndex(p)]).toBe(q.correct);
    }
  });

  it('drops wrong options down to maxOptions and always keeps the correct one', () => {
    const q = makeQuestion();
    const rng = mulberry32(2);
    for (let i = 0; i < 50; i++) {
      const p = presentQuestion(q, { shuffleOptions: true, maxOptions: 3 }, rng);
      expect(p.order).toHaveLength(3);
      expect(new Set(p.order).size).toBe(3);
      expect(p.order).toContain(q.correct);
    }
  });
});
