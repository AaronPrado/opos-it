import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { OposDb } from './db';
import { exportBackup, importBackup, parseBackup } from './backup';
import { recordAnswer } from './progress';
import { updateSettings, loadSettings } from './settings';
import { makeQuestion } from '../test/factories';

describe('backup', () => {
  it('exports and restores every table', async () => {
    const a = new OposDb('backup-a');
    await recordAnswer(a, { id: 's', mode: 'practice' }, makeQuestion(), {
      chosen: 0,
      confidence: 'sure',
      ms: 5,
    });
    await updateSettings(a, (s) => ({ ...s, theme: 'dark' }));
    await a.reviews.add({ questionId: 'bd-001', status: 'verified', by: 'ana', at: '2026-12-01' });
    const backup = await exportBackup(a);
    expect(backup.tables.answers).toHaveLength(1);
    expect(backup.tables.failed).toHaveLength(1);

    const text = JSON.stringify(backup);
    const parsed = parseBackup(text);
    expect(parsed.error).toBeUndefined();

    const b = new OposDb('backup-b');
    await b.answers.add({ ...backup.tables.answers[0], id: 99 } as never);
    await importBackup(b, parsed.backup!);
    expect(await b.answers.count()).toBe(1);
    expect(await b.failed.count()).toBe(1);
    expect(await b.reviews.count()).toBe(1);
    expect((await loadSettings(b)).theme).toBe('dark');
    await a.delete();
    await b.delete();
  });

  it('rejects files that are not backups', () => {
    expect(parseBackup('nope').error).toMatch(/JSON/);
    expect(parseBackup('{"app":"other"}').error).toMatch(/copia de seguridad/);
  });
});
