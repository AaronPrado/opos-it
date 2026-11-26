import { describe, expect, it } from 'vitest';
import {
  blankStrategy,
  computeScore,
  confidenceBreakdown,
  penaltyPerWrong,
  type ScoredItem,
} from './scoring';

const item = (
  chosen: number | null,
  confidence: ScoredItem['confidence'] = 'sure',
  optionCount = 4,
): ScoredItem => ({
  optionCount,
  chosen,
  correctIndex: 0,
  confidence,
});

describe('penaltyPerWrong', () => {
  it('uses errors/(n-1) for the standard formula', () => {
    expect(penaltyPerWrong({ type: 'standard' }, 4)).toBeCloseTo(1 / 3);
    expect(penaltyPerWrong({ type: 'standard' }, 3)).toBe(0.5);
    expect(penaltyPerWrong({ type: 'none' }, 4)).toBe(0);
    expect(penaltyPerWrong({ type: 'custom', value: 0.25 }, 4)).toBe(0.25);
  });
});

describe('computeScore', () => {
  it('without penalty counts only hits', () => {
    const s = computeScore([item(0), item(1), item(null), item(0)], { type: 'none' });
    expect(s).toMatchObject({ correct: 2, wrong: 1, blank: 1, net: 2, score10: 5, scaled: 10 });
  });

  it('applies the standard formula: hits - errors/(n-1)', () => {
    // 6 hits, 3 errors with 4 options -> 6 - 1 = 5 out of 10 questions (1 blank)
    const items = [...Array(6)]
      .map(() => item(0))
      .concat(
        [...Array(3)].map(() => item(2)),
        [item(null)],
      );
    const s = computeScore(items, { type: 'standard' });
    expect(s.net).toBe(5);
    expect(s.score10).toBe(5);
    expect(s.scaled).toBe(10);
  });

  it('uses the number of options shown in each question', () => {
    // 3-option question: a wrong answer costs 0.5
    const s = computeScore([item(0, 'sure', 3), item(1, 'sure', 3)], { type: 'standard' });
    expect(s.net).toBe(0.5);
  });

  it('applies a custom penalty and scales to the exam maximum', () => {
    const s = computeScore(
      [item(0), item(0), item(1), item(1)],
      { type: 'custom', value: 0.5 },
      30,
    );
    expect(s.net).toBe(1);
    expect(s.score10).toBe(2.5);
    expect(s.scaled).toBe(7.5);
  });

  it('never returns a negative grade, although the net value can be negative', () => {
    const s = computeScore([item(1), item(1), item(1)], { type: 'standard' });
    expect(s.net).toBe(-1);
    expect(s.score10).toBe(0);
  });

  it('handles an empty test', () => {
    expect(computeScore([], { type: 'standard' }).score10).toBe(0);
  });
});

describe('blankStrategy', () => {
  it('shows the score if doubtful answers had been left blank', () => {
    const items = [
      item(0),
      item(0),
      item(1, 'doubt'),
      item(1, 'guess'),
      item(0, 'doubt'),
      item(null),
    ];
    const { actual, scenarios } = blankStrategy(items, { type: 'standard' });
    // actual: 3 hits, 2 errors -> 3 - 2/3 = 2.333 -> 7.78/20
    expect(actual.net).toBeCloseTo(2.33, 2);
    const [guessOnly, doubtAndGuess] = scenarios;
    // blank the guess: 3 hits, 1 error -> 2.667
    expect(guessOnly!.affected).toBe(1);
    expect(guessOnly!.score.net).toBeCloseTo(2.67, 2);
    expect(guessOnly!.delta).toBeGreaterThan(0);
    // blank doubt + guess: 2 hits, 0 errors -> 2
    expect(doubtAndGuess!.affected).toBe(3);
    expect(doubtAndGuess!.score.net).toBe(2);
    expect(doubtAndGuess!.delta).toBeLessThan(0);
  });

  it('without penalty, leaving answers blank can never help', () => {
    const items = [item(1, 'guess'), item(0, 'guess')];
    const { scenarios } = blankStrategy(items, { type: 'none' });
    expect(scenarios[0]!.delta).toBeLessThanOrEqual(0);
  });
});

describe('confidenceBreakdown', () => {
  it('groups answered items by confidence', () => {
    const b = confidenceBreakdown([
      item(0),
      item(1, 'doubt'),
      item(0, 'doubt'),
      item(null, 'guess'),
    ]);
    expect(b).toEqual([
      { confidence: 'sure', answered: 1, correct: 1, wrong: 0 },
      { confidence: 'doubt', answered: 2, correct: 1, wrong: 1 },
      { confidence: 'guess', answered: 0, correct: 0, wrong: 0 },
    ]);
  });
});
