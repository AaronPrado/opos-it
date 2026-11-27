import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { OposDb } from './db';
import {
  finishSession,
  recordAnswer,
  recordAnswers,
  recordExercise,
  removeFailed,
  resetProgress,
  startSession,
} from './progress';
import { DEFAULT_SETTINGS, loadSettings, parseSettings, updateSettings } from './settings';
import { makeQuestion } from '../test/factories';

let n = 0;
const dbs: OposDb[] = [];
const freshDb = () => {
  const db = new OposDb(`test-${n++}`);
  dbs.push(db);
  return db;
};
afterEach(async () => {
  for (const db of dbs.splice(0)) await db.delete();
});

describe('progress', () => {
  it('stores sessions and answers with correctness computed from the question', async () => {
    const db = freshDb();
    const q = makeQuestion();
    const session = await startSession(db, {
      mode: 'practice',
      profileId: 'p',
      questionIds: [q.id],
      config: {},
    });
    await recordAnswer(db, session, q, { chosen: 1, confidence: 'doubt', ms: 1200 });
    await recordAnswer(db, session, q, { chosen: 0, confidence: 'sure', ms: 800 });
    await recordAnswer(db, session, q, { chosen: null, confidence: 'guess', ms: 100 });
    const answers = await db.answers.where('sessionId').equals(session.id).toArray();
    expect(answers.map((a) => a.correct)).toEqual([true, false, false]);
    expect(answers[0]).toMatchObject({
      moduleId: 'bd',
      topicId: 'consultas',
      mode: 'practice',
      confidence: 'doubt',
    });

    await finishSession(db, session.id, { correct: 1, wrong: 1, blank: 1, totalMs: 2100 });
    expect((await db.sessions.get(session.id))?.summary?.correct).toBe(1);

    await resetProgress(db);
    expect(await db.answers.count()).toBe(0);
  });
});

describe('settings', () => {
  it('returns defaults when nothing is stored or data is invalid', async () => {
    const db = freshDb();
    expect(await loadSettings(db)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ theme: 'purple' })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ theme: 'dark' }).shuffleOptions).toBe(true);
  });

  it('persists updates', async () => {
    const db = freshDb();
    await updateSettings(db, (s) => ({
      ...s,
      theme: 'dark',
      examDateOverrides: { x: '2027-02-20' },
    }));
    const s = await loadSettings(db);
    expect(s.theme).toBe('dark');
    expect(s.examDateOverrides.x).toBe('2027-02-20');
  });
});

describe('recordAnswer hooks', () => {
  const q = makeQuestion({ id: 'si-003', moduleId: 'si', topicId: 'redes', correct: 2 });
  const ans = (chosen: number | null, confidence: 'sure' | 'doubt' | 'guess' = 'sure') => ({
    chosen,
    confidence,
    ms: 10,
  });

  it('adds failures from any mode without duplicates and removes after the exit streak', async () => {
    const db = freshDb();
    const practice = { id: 's1', mode: 'practice' as const };
    const mock = { id: 's2', mode: 'mock' as const };
    const errors = { id: 's3', mode: 'errors' as const };

    expect((await recordAnswer(db, practice, q, ans(0))).failedEvent).toBe('added');
    expect((await recordAnswer(db, mock, q, ans(1))).failedEvent).toBe('incremented');
    expect(await db.failed.count()).toBe(1);
    expect((await db.failed.get('si-003'))?.failCount).toBe(2);

    expect((await recordAnswer(db, errors, q, ans(2))).failedEvent).toBe('streak');
    expect((await recordAnswer(db, errors, q, ans(0))).failedEvent).toBe('incremented');
    expect((await db.failed.get('si-003'))?.correctStreak).toBe(0);
    await recordAnswer(db, errors, q, ans(2));
    expect((await recordAnswer(db, errors, q, ans(2))).failedEvent).toBe('removed');
    expect(await db.failed.count()).toBe(0);
  });

  it('honours the blank and exit-streak settings', async () => {
    const db = freshDb();
    await updateSettings(db, (s) => ({ ...s, blankCountsAsFail: true, errorsExitStreak: 1 }));
    expect((await recordAnswer(db, { id: 's', mode: 'practice' }, q, ans(null))).failedEvent).toBe(
      'added',
    );
    expect((await recordAnswer(db, { id: 's', mode: 'errors' }, q, ans(2))).failedEvent).toBe(
      'removed',
    );
  });

  it('feeds the Leitner boxes with failed and doubtful answers', async () => {
    const db = freshDb();
    await recordAnswer(db, { id: 's', mode: 'practice' }, q, ans(2, 'doubt'));
    expect((await db.leitner.get('si-003'))?.box).toBe(1);
    await recordAnswer(db, { id: 'r', mode: 'review' }, q, ans(2));
    expect((await db.leitner.get('si-003'))?.box).toBe(2);
    await recordAnswer(db, { id: 'p', mode: 'practice' }, q, ans(2));
    expect((await db.leitner.get('si-003'))?.box).toBe(2);
  });
});

describe('other progress helpers', () => {
  it('records quizzes corrected at the end, exercises, manual removals and resets', async () => {
    const db = freshDb();
    const q1 = makeQuestion({ id: 'a-1' });
    const q2 = makeQuestion({ id: 'a-2' });
    const results = await recordAnswers(db, { id: 'm', mode: 'mock' }, [
      { question: q1, answer: { chosen: 0, confidence: 'sure', ms: 1 } },
      { question: q2, answer: { chosen: 1, confidence: 'sure', ms: 1 } },
    ]);
    expect(results.map((r) => r.failedEvent)).toEqual(['added', 'none']);
    await removeFailed(db, 'a-1');
    expect(await db.failed.count()).toBe(0);

    await recordExercise(db, { kind: 'chmod', variant: 'umask', seed: 3, correct: true });
    expect((await db.exercises.toArray())[0]).toMatchObject({ kind: 'chmod', correct: true });

    await db.reviews.add({ questionId: 'a-1', status: 'verified', by: 'x', at: '2026-12-01' });
    await resetProgress(db);
    expect(await db.answers.count()).toBe(0);
    expect(await db.exercises.count()).toBe(0);
    // reviews are shared content, not personal progress
    expect(await db.reviews.count()).toBe(1);
  });
});

describe('recordAnswers in one transaction', () => {
  it('applies the answers in order, so a repeated question updates its own entry', async () => {
    const db = freshDb();
    const q = makeQuestion({ id: 'z-1' });
    const r = await recordAnswers(db, { id: 's', mode: 'mock' }, [
      { question: q, answer: { chosen: 0, confidence: 'sure', ms: 1 } },
      { question: q, answer: { chosen: 0, confidence: 'sure', ms: 1 } },
    ]);
    expect(r.map((x) => x.failedEvent)).toEqual(['added', 'incremented']);
    expect((await db.failed.get('z-1'))?.failCount).toBe(2);
    expect(await db.answers.count()).toBe(2);
  });
});
