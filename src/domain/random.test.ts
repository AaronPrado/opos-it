import { describe, expect, it } from 'vitest';
import { mulberry32, randomInt, sample, shuffle } from './random';

describe('random', () => {
  it('is deterministic for a given seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('shuffle keeps every element exactly once and does not mutate the input', () => {
    const input = Array.from({ length: 50 }, (_, i) => i);
    const copy = input.slice();
    const out = shuffle(input, mulberry32(1));
    expect(input).toEqual(copy);
    expect(out.slice().sort((x, y) => x - y)).toEqual(input);
    expect(out).not.toEqual(input);
  });

  it('shuffle produces every permutation of 3 elements with similar frequency', () => {
    const rng = mulberry32(7);
    const counts = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const key = shuffle([1, 2, 3], rng).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    for (const c of counts.values()) expect(c).toBeGreaterThan(850);
  });

  it('sample returns distinct items and caps at the pool size', () => {
    const out = sample([1, 2, 3, 4, 5], 3, mulberry32(3));
    expect(new Set(out).size).toBe(3);
    expect(sample([1, 2], 10, mulberry32(3))).toHaveLength(2);
  });

  it('randomInt stays within bounds', () => {
    const rng = mulberry32(9);
    for (let i = 0; i < 1000; i++) {
      const n = randomInt(-3, 3, rng);
      expect(n).toBeGreaterThanOrEqual(-3);
      expect(n).toBeLessThanOrEqual(3);
    }
  });
});
