import { describe, expect, it } from 'vitest';
import { buildMock, mockDistribution } from './mock';
import { makeQuestion } from '../test/factories';
import { mulberry32 } from './random';

const questions = [
  ...Array.from({ length: 40 }, (_, i) => makeQuestion({ id: `a-${i}`, moduleId: 'a' })),
  ...Array.from({ length: 40 }, (_, i) => makeQuestion({ id: `b-${i}`, moduleId: 'b' })),
  ...Array.from({ length: 5 }, (_, i) =>
    makeQuestion({ id: `c-${i}`, moduleId: 'c', status: 'verified' }),
  ),
  makeQuestion({ id: 'a-discarded', moduleId: 'a', status: 'discarded' }),
];
const modules = [
  { moduleId: 'a', weight: 3 },
  { moduleId: 'b', weight: 1 },
  { moduleId: 'c', weight: 1 },
];
const config = {
  questionCount: 20,
  optionsPerQuestion: 4 as const,
  moduleIds: ['a', 'b', 'c'],
  statuses: ['unverified' as const, 'verified' as const],
};

describe('buildMock', () => {
  it('follows the module weights', () => {
    expect(Object.fromEntries(mockDistribution(questions, modules, config))).toEqual({
      a: 12,
      b: 4,
      c: 4,
    });
  });

  it('builds the requested number of distinct questions, never discarded ones', () => {
    const items = buildMock(questions, modules, config, mulberry32(1));
    expect(items).toHaveLength(20);
    expect(new Set(items.map((i) => i.question.id)).size).toBe(20);
    expect(items.some((i) => i.question.status === 'discarded')).toBe(false);
  });

  it('only uses the selected modules and statuses', () => {
    const items = buildMock(
      questions,
      modules,
      { ...config, moduleIds: ['c'], statuses: ['verified'] },
      mulberry32(2),
    );
    expect(items).toHaveLength(5);
    expect(items.every((i) => i.question.moduleId === 'c')).toBe(true);
  });

  it('reduces the options to 3 when configured', () => {
    const items = buildMock(
      questions,
      modules,
      { ...config, optionsPerQuestion: 3 },
      mulberry32(3),
    );
    expect(items.every((i) => i.order.length === 3 && i.order.includes(i.question.correct))).toBe(
      true,
    );
  });
});
