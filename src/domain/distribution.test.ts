import { describe, expect, it } from 'vitest';
import { distributeQuestions } from './distribution';

const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

describe('distributeQuestions', () => {
  it('splits proportionally to the weights', () => {
    const r = distributeQuestions(
      [
        { moduleId: 'a', weight: 3, available: 100 },
        { moduleId: 'b', weight: 2, available: 100 },
        { moduleId: 'c', weight: 1, available: 100 },
      ],
      60,
    );
    expect(Object.fromEntries(r)).toEqual({ a: 30, b: 20, c: 10 });
  });

  it('always returns the requested total when there are enough questions', () => {
    const modules = [
      { moduleId: 'a', weight: 3, available: 50 },
      { moduleId: 'b', weight: 2, available: 50 },
      { moduleId: 'c', weight: 1, available: 50 },
      { moduleId: 'd', weight: 0.25, available: 50 },
    ];
    for (let n = 1; n <= 150; n++) expect(sum(distributeQuestions(modules, n))).toBe(n);
  });

  it('redistributes what a module cannot supply', () => {
    const r = distributeQuestions(
      [
        { moduleId: 'a', weight: 3, available: 5 },
        { moduleId: 'b', weight: 1, available: 100 },
      ],
      40,
    );
    expect(r.get('a')).toBe(5);
    expect(r.get('b')).toBe(35);
  });

  it('caps the total at the available questions and ignores zero weights', () => {
    const r = distributeQuestions(
      [
        { moduleId: 'a', weight: 1, available: 3 },
        { moduleId: 'b', weight: 0, available: 100 },
      ],
      40,
    );
    expect(Object.fromEntries(r)).toEqual({ a: 3, b: 0 });
  });
});
