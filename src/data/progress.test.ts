import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { OposDb } from './db';
import { finishSession, recordAnswer, resetProgress, startSession } from './progress';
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
