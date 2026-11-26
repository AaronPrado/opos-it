import { describe, expect, it } from 'vitest';
import { createQuiz, quizReducer, summarize, type QuizAction, type QuizState } from './quizSession';
import { presentQuestion } from './presentation';
import { makeQuestion } from '../test/factories';

const items = [
  presentQuestion(makeQuestion({ id: 'q1' }), { shuffleOptions: false }),
  presentQuestion(makeQuestion({ id: 'q2' }), { shuffleOptions: false }),
  presentQuestion(makeQuestion({ id: 'q3' }), { shuffleOptions: false }),
];
const run = (state: QuizState, actions: QuizAction[]) => actions.reduce(quizReducer, state);

describe('quizReducer, immediate feedback', () => {
  it('reveals on select and locks the answer', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [{ type: 'select', displayIndex: 0 }]);
    expect(s.revealed).toBe(true);
    expect(s.selected).toBe(0);
    s = run(s, [{ type: 'select', displayIndex: 1 }]);
    expect(s.selected).toBe(0);
  });

  it('ignores confidence changes once revealed', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [
      { type: 'confidence', value: 'doubt' },
      { type: 'select', displayIndex: 1 },
      { type: 'confidence', value: 'guess' },
    ]);
    expect(s.confidence).toBe('doubt');
  });

  it('first "next" on an unanswered question reveals it, the second advances as blank', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [{ type: 'next', now: 100 }]);
    expect(s.revealed).toBe(true);
    expect(s.index).toBe(0);
    s = run(s, [{ type: 'next', now: 200 }]);
    expect(s.index).toBe(1);
    expect(s.answers[0]).toEqual({ chosen: null, confidence: 'sure', ms: 200 });
  });

  it('records time per question and finishes after the last one', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [
      { type: 'select', displayIndex: 1 },
      { type: 'next', now: 1000 },
      { type: 'select', displayIndex: 0 },
      { type: 'next', now: 2500 },
      { type: 'blank' },
      { type: 'next', now: 3000 },
    ]);
    expect(s.finished).toBe(true);
    expect(s.answers.map((a) => a?.ms)).toEqual([1000, 1500, 500]);
    expect(summarize(s)).toEqual({ total: 3, correct: 1, wrong: 1, blank: 1, totalMs: 3000 });
  });
});

describe('quizReducer, feedback at the end', () => {
  it('allows changing the answer until moving on', () => {
    let s = createQuiz(items, 'end', 0);
    s = run(s, [
      { type: 'select', displayIndex: 0 },
      { type: 'select', displayIndex: 1 },
    ]);
    expect(s.revealed).toBe(false);
    s = run(s, [{ type: 'next', now: 10 }]);
    expect(s.answers[0]?.chosen).toBe(1);
    expect(s.index).toBe(1);
  });

  it('finish fills unvisited questions as blank', () => {
    let s = createQuiz(items, 'end', 0);
    s = run(s, [
      { type: 'select', displayIndex: 1 },
      { type: 'confidence', value: 'doubt' },
      { type: 'finish', now: 50 },
    ]);
    expect(s.finished).toBe(true);
    expect(s.answers[0]).toEqual({ chosen: 1, confidence: 'doubt', ms: 50 });
    expect(s.answers[1]?.chosen).toBeNull();
    expect(summarize(s)).toMatchObject({ correct: 1, blank: 2 });
  });

  it('an empty quiz is finished from the start', () => {
    expect(createQuiz([], 'end', 0).finished).toBe(true);
  });
});
