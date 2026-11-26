import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../domain/random';
import {
  ALPHABET,
  LETTER_RULES,
  NUMBER_RULES,
  letterAt,
  letterIndex,
  letterSeries,
  numberSeries,
  seriesGenerator,
} from './series';

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 104729 + 7);
const diffs = (t: number[]) => t.slice(1).map((v, i) => v - t[i]!);

describe('number series follow their rule', () => {
  it('arithmetic: constant difference', () => {
    for (const seed of SEEDS) {
      const s = numberSeries('arithmetic', mulberry32(seed));
      const all = [...s.terms, s.next];
      expect(new Set(diffs(all)).size).toBe(1);
    }
  });
  it('geometric: constant ratio', () => {
    for (const seed of SEEDS) {
      const s = numberSeries('geometric', mulberry32(seed));
      const all = [...s.terms, s.next];
      const ratios = all.slice(1).map((v, i) => v / all[i]!);
      expect(new Set(ratios).size).toBe(1);
    }
  });
  it('second order: differences grow by a constant', () => {
    for (const seed of SEEDS) {
      const s = numberSeries('second-order', mulberry32(seed));
      expect(new Set(diffs(diffs([...s.terms, s.next]))).size).toBe(1);
    }
  });
  it('interleaved: both sub-series are arithmetic', () => {
    for (const seed of SEEDS) {
      const s = numberSeries('interleaved', mulberry32(seed));
      const all = [...s.terms, s.next];
      expect(new Set(diffs(all.filter((_, i) => i % 2 === 0))).size).toBe(1);
      expect(new Set(diffs(all.filter((_, i) => i % 2 === 1))).size).toBe(1);
    }
  });
  it('alternating operations: +a then ×m', () => {
    for (const seed of SEEDS) {
      const s = numberSeries('alternating-ops', mulberry32(seed));
      const all = [...s.terms, s.next];
      const add = all[1]! - all[0]!;
      const mul = all[2]! / all[1]!;
      for (let i = 0; i < all.length - 1; i++)
        expect(all[i + 1]).toBe(i % 2 === 0 ? all[i]! + add : all[i]! * mul);
    }
  });
  it('fibonacci: sum of the two previous', () => {
    for (const seed of SEEDS) {
      const all = (({ terms, next }) => [...terms, next])(
        numberSeries('fibonacci', mulberry32(seed)),
      );
      for (let i = 2; i < all.length; i++) expect(all[i]).toBe(all[i - 1]! + all[i - 2]!);
    }
  });
  it('squares or cubes plus a constant', () => {
    for (const seed of SEEDS) {
      const s = numberSeries('squares', mulberry32(seed));
      const all = [...s.terms, s.next];
      // third differences of cubes and second differences of squares are constant
      const d2 = diffs(diffs(all));
      const d3 = diffs(d2);
      expect(new Set(d2).size === 1 || new Set(d3).size === 1).toBe(true);
    }
  });
  it('every rule is covered', () => {
    expect(NUMBER_RULES).toHaveLength(7);
  });
});

describe('letter series', () => {
  it('uses the 27-letter Spanish alphabet with wrap-around', () => {
    expect(ALPHABET).toHaveLength(27);
    expect(letterAt(14)).toBe('Ñ');
    expect(letterAt(27)).toBe('A');
    expect(letterAt(-1)).toBe('Z');
  });

  const steps = (letters: string[]) =>
    letters.slice(1).map((c, i) => (((letterIndex(c) - letterIndex(letters[i]!)) % 27) + 27) % 27);

  it('constant step and growing step', () => {
    for (const seed of SEEDS) {
      const s = letterSeries('step', mulberry32(seed));
      expect(new Set(steps([...s.terms, s.next])).size).toBe(1);
      const g = letterSeries('growing-step', mulberry32(seed));
      expect(steps([...g.terms, g.next])).toEqual([1, 2, 3, 4, 5, 6]);
    }
  });

  it('interleaved and two alternating steps', () => {
    for (const seed of SEEDS) {
      const s = letterSeries('interleaved', mulberry32(seed));
      const all = [...s.terms, s.next];
      expect(new Set(steps(all.filter((_, i) => i % 2 === 0))).size).toBe(1);
      expect(new Set(steps(all.filter((_, i) => i % 2 === 1))).size).toBe(1);
      const t = letterSeries('two-steps', mulberry32(seed));
      const st = steps([...t.terms, t.next]);
      expect(new Set(st.filter((_, i) => i % 2 === 0)).size).toBe(1);
      expect(new Set(st.filter((_, i) => i % 2 === 1)).size).toBe(1);
    }
    expect(LETTER_RULES).toHaveLength(4);
  });
});

describe('seriesGenerator', () => {
  it('always offers 4 distinct options including the answer', () => {
    for (const variant of ['mixed', 'numbers', 'letters'])
      for (const seed of SEEDS) {
        const ex = seriesGenerator.generate(seed, variant);
        expect(ex.choices!.options).toHaveLength(4);
        expect(new Set(ex.choices!.options).size).toBe(4);
        expect(ex.solution).toContain(ex.choices!.options[ex.choices!.correct]!);
      }
  });
});
