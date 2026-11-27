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
  it('lets the user change the answer until checking it, then locks it', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [
      { type: 'select', displayIndex: 0 },
      { type: 'select', displayIndex: 2 },
    ]);
    expect(s.revealed).toBe(false);
    expect(s.selected).toBe(2);
    s = run(s, [{ type: 'next', now: 10 }]);
    expect(s.revealed).toBe(true);
    s = run(s, [{ type: 'select', displayIndex: 1 }]);
    expect(s.selected).toBe(2);
  });

  it('allows setting the confidence after choosing and before checking', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [
      { type: 'select', displayIndex: 1 },
      { type: 'confidence', value: 'doubt' },
      { type: 'next', now: 10 },
      { type: 'next', now: 20 },
    ]);
    expect(s.answers[0]).toMatchObject({ chosen: 1, confidence: 'doubt' });
  });

  it('ignores confidence changes once revealed', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [
      { type: 'confidence', value: 'doubt' },
      { type: 'select', displayIndex: 1 },
      { type: 'next', now: 5 },
      { type: 'confidence', value: 'guess' },
    ]);
    expect(s.confidence).toBe('doubt');
  });

  it('"next" with nothing chosen does nothing; "blank" reveals it as unanswered', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [{ type: 'next', now: 100 }]);
    expect(s.revealed).toBe(false);
    expect(s.index).toBe(0);
    s = run(s, [{ type: 'blank' }]);
    expect(s.revealed).toBe(true);
    s = run(s, [{ type: 'next', now: 200 }]);
    expect(s.index).toBe(1);
    expect(s.answers[0]).toEqual({ chosen: null, confidence: 'sure', ms: 200 });
  });

  it('records time per question and finishes after the last one', () => {
    let s = createQuiz(items, 'immediate', 0);
    s = run(s, [
      { type: 'select', displayIndex: 1 },
      { type: 'next', now: 900 },
      { type: 'next', now: 1000 },
      { type: 'select', displayIndex: 0 },
      { type: 'next', now: 2400 },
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

describe('quizReducer, navigation in "end" mode', () => {
  it('goes back to a previous question keeping its answer and accumulating time', () => {
    let s = createQuiz(items, 'end', 0);
    s = run(s, [
      { type: 'select', displayIndex: 2 },
      { type: 'confidence', value: 'guess' },
      { type: 'next', now: 1000 },
      { type: 'goto', index: 0, now: 1500 },
    ]);
    expect(s.index).toBe(0);
    expect(s.selected).toBe(2);
    expect(s.confidence).toBe('guess');
    s = run(s, [
      { type: 'select', displayIndex: 1 },
      { type: 'goto', index: 2, now: 2000 },
    ]);
    expect(s.answers[0]).toEqual({ chosen: 1, confidence: 'guess', ms: 1500 });
    expect(s.answers[1]).toEqual({ chosen: null, confidence: 'sure', ms: 500 });
  });

  it('"next" jumps to the next unanswered question; once all are answered it moves forward and finishes on the last', () => {
    let s = createQuiz(items, 'end', 0);
    s = run(s, [
      { type: 'goto', index: 2, now: 0 },
      { type: 'select', displayIndex: 0 },
      { type: 'next', now: 10 },
    ]);
    // q1 was visited (committed as blank by goto), so the next unanswered is q2
    expect(s.index).toBe(1);
    s = run(s, [{ type: 'next', now: 20 }]);
    expect(s.index).toBe(2);
    expect(s.finished).toBe(false);
    s = run(s, [{ type: 'next', now: 30 }]);
    expect(s.finished).toBe(true);
  });

  it('ignores goto in immediate mode', () => {
    const s = run(createQuiz(items, 'immediate', 0), [{ type: 'goto', index: 2, now: 1 }]);
    expect(s.index).toBe(0);
  });
});

describe('quiz helpers', () => {
  it('counts unanswered questions including the current selection', async () => {
    const { unansweredCount } = await import('./quizSession');
    let s = createQuiz(items, 'end', 0);
    expect(unansweredCount(s)).toBe(3);
    s = run(s, [{ type: 'select', displayIndex: 0 }]);
    expect(unansweredCount(s)).toBe(2);
    s = run(s, [{ type: 'next', now: 1 }, { type: 'blank' }]);
    expect(unansweredCount(s)).toBe(2);
  });

  it('labels the main action', async () => {
    const { primaryActionLabel } = await import('./quizSession');
    let s = createQuiz(items, 'immediate', 0);
    expect(primaryActionLabel(s)).toBe('Corregir');
    s = run(s, [
      { type: 'select', displayIndex: 0 },
      { type: 'next', now: 1 },
    ]);
    expect(primaryActionLabel(s)).toBe('Siguiente');
    let e = createQuiz(items, 'end', 0);
    e = run(e, [{ type: 'goto', index: 2, now: 1 }]);
    // q1 visited (blank), q2 not answered: the last question is not the end yet
    expect(primaryActionLabel(e)).toBe('Siguiente');
    e = run(e, [
      { type: 'goto', index: 1, now: 2 },
      { type: 'goto', index: 2, now: 3 },
    ]);
    expect(primaryActionLabel(e)).toBe('Terminar');
  });
});
