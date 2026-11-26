import { describe, expect, it } from 'vitest';
import { restoreQuiz, serializeQuiz } from './quizPersistence';
import { createQuiz, quizReducer } from './quizSession';
import { presentQuestion } from './presentation';
import { makeQuestion } from '../test/factories';

const q1 = makeQuestion({ id: 'q1' });
const q2 = makeQuestion({ id: 'q2', options: ['a', 'b', 'c'], correct: 2 });
const byId = new Map([q1, q2].map((q) => [q.id, q]));

function progressed() {
  let s = createQuiz(
    [presentQuestion(q1, { shuffleOptions: false }), { question: q2, order: [2, 0, 1] }],
    'end',
    0,
  );
  s = quizReducer(s, { type: 'select', displayIndex: 1 });
  s = quizReducer(s, { type: 'next', now: 5000 });
  return s;
}

describe('quiz persistence', () => {
  it('round-trips a quiz in progress through JSON', () => {
    const s = progressed();
    const saved = JSON.parse(JSON.stringify(serializeQuiz('mock', { deadline: 99 }, s, 6000)));
    const r = restoreQuiz(saved, byId, 60_000)!;
    expect(r.meta).toEqual({ deadline: 99 });
    expect(r.quiz.index).toBe(1);
    expect(r.quiz.answers[0]).toEqual({ chosen: 1, confidence: 'sure', ms: 5000 });
    expect(r.quiz.items[1]!.order).toEqual([2, 0, 1]);
    expect(r.quiz.items[1]!.question).toBe(q2);
    // time away is not added to the current question
    expect(r.quiz.itemStartedAt).toBe(60_000);
  });

  it('rejects finished, malformed or outdated quizzes', () => {
    const s = progressed();
    expect(restoreQuiz(null, byId, 0)).toBeNull();
    expect(restoreQuiz({ version: 2 }, byId, 0)).toBeNull();
    expect(restoreQuiz(serializeQuiz('mock', {}, { ...s, finished: true }, 0), byId, 0)).toBeNull();
    expect(restoreQuiz(serializeQuiz('mock', {}, s, 0), new Map([[q1.id, q1]]), 0)).toBeNull();
    const fewerOptions = new Map(byId);
    fewerOptions.set('q2', { ...q2, options: ['a', 'b'], correct: 0 } as typeof q2);
    expect(restoreQuiz(serializeQuiz('mock', {}, s, 0), fewerOptions, 0)).toBeNull();
  });
});
