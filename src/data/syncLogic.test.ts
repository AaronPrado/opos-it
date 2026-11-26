import { describe, expect, it } from 'vitest';
import { fromRemoteReview, missingQuestions, missingReviews, toRemoteReview } from './syncLogic';
import { makeQuestion } from '../test/factories';

describe('sync logic', () => {
  const review = {
    questionId: 'bd-001',
    status: 'verified' as const,
    by: 'ana',
    at: '2026-12-01T10:00:00.000Z',
    note: 'ok',
  };

  it('maps reviews to rows and back', () => {
    expect(fromRemoteReview(toRemoteReview(review))).toEqual(review);
    const { note: _note, ...noNote } = review;
    expect(fromRemoteReview({ ...toRemoteReview(noNote), note: null })).toEqual(noNote);
  });

  it('only downloads reviews that are missing locally (timestamps normalised)', () => {
    const remote = [
      { ...toRemoteReview(review), reviewed_at: '2026-12-01T10:00:00+00:00' },
      toRemoteReview({ ...review, by: 'luis' }),
    ];
    expect(missingReviews([review], remote).map((r) => r.by)).toEqual(['luis']);
  });

  it('downloads valid unknown questions and reports invalid ones', () => {
    const q = makeQuestion({ id: 'bd-900' });
    const r = missingQuestions(new Set(['bd-001']), [
      { id: 'bd-001', module_id: 'bd', data: makeQuestion() },
      { id: 'bd-900', module_id: 'bd', data: q },
      { id: 'bd-901', module_id: 'bd', data: { id: 'bd-901' } },
      { id: 'bd-902', module_id: 'bd', data: makeQuestion({ id: 'other' }) },
    ]);
    expect(r.questions.map((x) => x.id)).toEqual(['bd-900']);
    expect(r.invalid).toEqual(['bd-901', 'bd-902']);
  });
});
