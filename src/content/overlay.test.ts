import { describe, expect, it } from 'vitest';
import { buildCatalog } from './catalog';
import { mergeCatalog, latestReviews } from './overlay';
import { makeQuestion } from '../test/factories';

const modules = { modules: [{ id: 'bd', name: 'BD', topics: [{ id: 'consultas', name: 'C' }] }] };
const base = buildCatalog({
  modules,
  questionFiles: [
    {
      moduleId: 'bd',
      questions: [makeQuestion({ id: 'bd-001' }), makeQuestion({ id: 'bd-002', stem: 'x' })],
    },
  ],
  exams: [],
});

describe('mergeCatalog', () => {
  it('adds imported questions without replacing repository ones', () => {
    const merged = mergeCatalog(
      base,
      [makeQuestion({ id: 'bd-003' }), makeQuestion({ id: 'bd-001', stem: 'otro' })],
      [],
    );
    expect(merged.questions.map((q) => q.id)).toEqual(['bd-001', 'bd-002', 'bd-003']);
    expect(merged.questionsById.get('bd-001')?.stem).not.toBe('otro');
  });

  it('applies the latest review on top of the stored status', () => {
    const merged = mergeCatalog(
      base,
      [],
      [
        { questionId: 'bd-001', status: 'verified', by: 'ana', at: '2026-12-01T10:00:00Z' },
        {
          questionId: 'bd-001',
          status: 'discarded',
          by: 'luis',
          at: '2026-12-02T10:00:00Z',
          note: 'ambigua',
        },
        { questionId: 'bd-002', status: 'verified', by: 'ana', at: '2026-12-01T10:00:00Z' },
      ],
    );
    expect(merged.questionsById.get('bd-001')).toMatchObject({
      status: 'discarded',
      review: { by: 'luis', note: 'ambigua' },
    });
    expect(merged.questionsById.get('bd-002')?.status).toBe('verified');
    expect(base.questionsById.get('bd-001')?.status).toBe('unverified');
  });

  it('latestReviews keeps one review per question', () => {
    const m = latestReviews([
      { questionId: 'a', status: 'verified', by: 'x', at: '2026-01-02' },
      { questionId: 'a', status: 'unverified', by: 'y', at: '2026-01-01' },
    ]);
    expect(m.get('a')?.by).toBe('x');
  });
});
