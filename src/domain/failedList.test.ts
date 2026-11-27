import { describe, expect, it } from 'vitest';
import {
  applyAnswer,
  buildErrorsExam,
  errorsExamOutcomes,
  sortFailed,
  type FailedEntry,
  type FailedRules,
} from './failedList';
import { makeQuestion } from '../test/factories';
import { mulberry32 } from './random';

const rules: FailedRules = { blankCountsAsFail: false, exitStreak: 2 };
const q = makeQuestion({ id: 'bd-007' });
const t0 = new Date('2026-12-01T10:00:00Z');
const t1 = new Date('2026-12-02T10:00:00Z');
const wrong = (inErrorsExam = false) => ({ question: q, chosen: 0, correct: false, inErrorsExam });
const right = (inErrorsExam = true) => ({ question: q, chosen: 1, correct: true, inErrorsExam });
const blank = (inErrorsExam = false) => ({
  question: q,
  chosen: null,
  correct: false,
  inErrorsExam,
});

describe('applyAnswer: adding to the list', () => {
  it('adds a failed question with count 1', () => {
    const r = applyAnswer(undefined, wrong(), rules, t0);
    expect(r.event).toBe('added');
    expect(r.entry).toMatchObject({
      questionId: 'bd-007',
      moduleId: 'bd',
      failCount: 1,
      correctStreak: 0,
    });
  });

  it('does not duplicate: increments the counter and updates the last failure date', () => {
    const first = applyAnswer(undefined, wrong(), rules, t0).entry!;
    const r = applyAnswer(first, wrong(), rules, t1);
    expect(r.event).toBe('incremented');
    expect(r.entry).toMatchObject({
      failCount: 2,
      firstFailedAt: t0.toISOString(),
      lastFailedAt: t1.toISOString(),
    });
  });

  it('adds failures from every mode, including the errors exam', () => {
    expect(applyAnswer(undefined, wrong(true), rules, t0).event).toBe('added');
  });

  it('ignores blanks by default and counts them when the setting is on', () => {
    expect(applyAnswer(undefined, blank(), rules, t0)).toEqual({ entry: null, event: 'none' });
    expect(applyAnswer(undefined, blank(), { ...rules, blankCountsAsFail: true }, t0).event).toBe(
      'added',
    );
  });

  it('ignores correct answers for questions that are not in the list', () => {
    expect(applyAnswer(undefined, right(), rules, t0)).toEqual({ entry: null, event: 'none' });
  });
});

describe('applyAnswer: leaving the list', () => {
  const inList = (): FailedEntry => applyAnswer(undefined, wrong(), rules, t0).entry!;

  it('counts consecutive correct answers in the errors exam and leaves at the threshold', () => {
    const a = applyAnswer(inList(), right(), rules, t1);
    expect(a.event).toBe('streak');
    expect(a.entry?.correctStreak).toBe(1);
    const b = applyAnswer(a.entry!, right(), rules, t1);
    expect(b).toEqual({ entry: null, event: 'removed' });
  });

  it('resets the streak to 0 on a new failure', () => {
    const a = applyAnswer(inList(), right(), rules, t1).entry!;
    const b = applyAnswer(a, wrong(true), rules, t1).entry!;
    expect(b.correctStreak).toBe(0);
    expect(b.failCount).toBe(2);
    expect(applyAnswer(b, right(), rules, t1).event).toBe('streak');
  });

  it('correct answers outside the errors exam do not change the streak', () => {
    const r = applyAnswer(inList(), right(false), rules, t1);
    expect(r.event).toBe('none');
    expect(r.entry?.correctStreak).toBe(0);
  });

  it('respects a configurable exit streak', () => {
    expect(applyAnswer(inList(), right(), { ...rules, exitStreak: 1 }, t1).event).toBe('removed');
    let e: FailedEntry | null = inList();
    for (let i = 0; i < 2; i++) e = applyAnswer(e!, right(), { ...rules, exitStreak: 3 }, t1).entry;
    expect(e?.correctStreak).toBe(2);
  });
});

describe('buildErrorsExam', () => {
  const questions = Array.from({ length: 30 }, (_, i) =>
    makeQuestion({ id: `q-${i}`, moduleId: i % 2 ? 'bd' : 'si', topicId: 'x' }),
  );
  const byId = new Map(questions.map((x) => [x.id, x]));
  const entries = questions.slice(0, 20).map((x): FailedEntry => ({
    questionId: x.id,
    moduleId: x.moduleId,
    topicId: x.topicId,
    failCount: 1,
    firstFailedAt: '',
    lastFailedAt: '',
    correctStreak: 0,
  }));
  const listed = new Set(entries.map((e) => e.questionId));

  it('contains only failed questions, without repetitions', () => {
    const exam = buildErrorsExam([...entries, entries[0]!], byId, { count: 50 }, mulberry32(1));
    expect(exam).toHaveLength(20);
    expect(exam.every((p) => listed.has(p.question.id))).toBe(true);
    expect(new Set(exam.map((p) => p.question.id)).size).toBe(exam.length);
  });

  it('limits the number of questions and filters by module', () => {
    expect(buildErrorsExam(entries, byId, { count: 5 }, mulberry32(2))).toHaveLength(5);
    const bd = buildErrorsExam(entries, byId, { count: 50, moduleIds: ['bd'] }, mulberry32(2));
    expect(bd).toHaveLength(10);
    expect(bd.every((p) => p.question.moduleId === 'bd')).toBe(true);
  });

  it('randomizes question order and shuffles the options', () => {
    const a = buildErrorsExam(entries, byId, { count: 20 }, mulberry32(3)).map(
      (p) => p.question.id,
    );
    const b = buildErrorsExam(entries, byId, { count: 20 }, mulberry32(4)).map(
      (p) => p.question.id,
    );
    expect(a).not.toEqual(b);
    expect(a).not.toEqual(entries.map((e) => e.questionId));
    const exam = buildErrorsExam(entries, byId, { count: 20 }, mulberry32(5));
    expect(exam.some((p) => p.order.join() !== '0,1,2,3')).toBe(true);
    for (const p of exam) expect(p.order.slice().sort().join()).toBe('0,1,2,3');
  });

  it('skips questions that no longer exist or were discarded', () => {
    const map = new Map(byId);
    map.delete('q-0');
    map.set('q-1', { ...map.get('q-1')!, status: 'discarded' });
    const exam = buildErrorsExam(entries, map, { count: 50 }, mulberry32(6));
    expect(exam.map((p) => p.question.id)).not.toContain('q-0');
    expect(exam.map((p) => p.question.id)).not.toContain('q-1');
    expect(exam).toHaveLength(18);
  });
});

describe('sortFailed', () => {
  const e = (id: string, failCount: number, lastFailedAt: string): FailedEntry => ({
    questionId: id,
    moduleId: 'bd',
    topicId: 'x',
    failCount,
    firstFailedAt: lastFailedAt,
    lastFailedAt,
    correctStreak: 0,
  });
  const list = [e('a', 1, '2026-12-03'), e('b', 3, '2026-12-01'), e('c', 2, '2026-12-02')];
  it('sorts by number of failures or by date, most relevant first', () => {
    expect(sortFailed(list, 'count').map((x) => x.questionId)).toEqual(['b', 'c', 'a']);
    expect(sortFailed(list, 'date').map((x) => x.questionId)).toEqual(['a', 'c', 'b']);
  });
});

describe('errorsExamOutcomes', () => {
  it('derives each outcome from the final failed list', () => {
    const entry = (questionId: string, correctStreak: number): FailedEntry => ({
      questionId,
      moduleId: 'bd',
      topicId: 'x',
      failCount: 1,
      firstFailedAt: '',
      lastFailedAt: '',
      correctStreak,
    });
    const failed = new Map([
      ['b', entry('b', 1)],
      ['c', entry('c', 0)],
      ['d', entry('d', 0)],
    ]);
    expect(
      errorsExamOutcomes(
        [
          { questionId: 'a', chosen: 1, correct: true },
          { questionId: 'b', chosen: 1, correct: true },
          { questionId: 'c', chosen: 0, correct: false },
          { questionId: 'd', chosen: null, correct: false },
        ],
        failed,
      ),
    ).toEqual([
      { kind: 'removed' },
      { kind: 'streak', streak: 1 },
      { kind: 'failed' },
      { kind: 'blank' },
    ]);
  });
});
