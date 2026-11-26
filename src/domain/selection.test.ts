import { describe, expect, it } from 'vitest';
import { filterQuestions, pickQuestions } from './selection';
import { makeQuestion } from '../test/factories';
import { mulberry32 } from './random';

const qs = [
  makeQuestion({ id: 'bd-001', difficulty: 1 }),
  makeQuestion({ id: 'bd-002', topicId: 'er', difficulty: 2, status: 'verified' }),
  makeQuestion({ id: 'si-001', moduleId: 'si', topicId: 'redes', difficulty: 3 }),
  makeQuestion({ id: 'si-002', moduleId: 'si', topicId: 'redes', status: 'discarded' }),
];

describe('filterQuestions', () => {
  it('returns everything with an empty filter', () => {
    expect(filterQuestions(qs, {})).toHaveLength(4);
  });
  it('filters by module, topic, difficulty and status', () => {
    expect(filterQuestions(qs, { moduleIds: ['si'] }).map((q) => q.id)).toEqual([
      'si-001',
      'si-002',
    ]);
    expect(filterQuestions(qs, { topicKeys: ['bd/er'] }).map((q) => q.id)).toEqual(['bd-002']);
    expect(filterQuestions(qs, { difficulties: [3] }).map((q) => q.id)).toEqual(['si-001']);
    expect(filterQuestions(qs, { statuses: ['verified'] }).map((q) => q.id)).toEqual(['bd-002']);
    expect(
      filterQuestions(qs, { moduleIds: ['si'], statuses: ['unverified', 'verified'] }).map(
        (q) => q.id,
      ),
    ).toEqual(['si-001']);
  });
});

describe('pickQuestions', () => {
  it('never repeats a question', () => {
    const out = pickQuestions(qs, 4, mulberry32(5));
    expect(new Set(out.map((q) => q.id)).size).toBe(4);
  });
  it('returns at most the pool size', () => {
    expect(pickQuestions(qs, 99)).toHaveLength(4);
  });
});
