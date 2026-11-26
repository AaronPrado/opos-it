import { z } from 'zod';
import type { OposDb } from './db';

export const BACKUP_TABLES = [
  'answers',
  'sessions',
  'failed',
  'leitner',
  'exercises',
  'paperAttempts',
  'settings',
  'reviews',
  'localQuestions',
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

const BackupSchema = z.object({
  app: z.literal('opos-it'),
  version: z.literal(1),
  exportedAt: z.string(),
  tables: z.object(
    Object.fromEntries(
      BACKUP_TABLES.map((t) => [t, z.array(z.record(z.string(), z.unknown())).default([])]),
    ) as Record<BackupTable, z.ZodDefault<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>>>>,
  ),
});
export type Backup = z.infer<typeof BackupSchema>;

export async function exportBackup(db: OposDb, now = new Date()): Promise<Backup> {
  const entries = await Promise.all(
    BACKUP_TABLES.map(async (t) => [t, await db.table(t).toArray()] as const),
  );
  return {
    app: 'opos-it',
    version: 1,
    exportedAt: now.toISOString(),
    tables: Object.fromEntries(entries) as Backup['tables'],
  };
}

export function parseBackup(text: string): { backup?: Backup; error?: string } {
  try {
    const result = BackupSchema.safeParse(JSON.parse(text));
    if (!result.success)
      return { error: 'El fichero no es una copia de seguridad de opos-it válida.' };
    return { backup: result.data };
  } catch {
    return { error: 'El fichero no es un JSON válido.' };
  }
}

/** Replaces every table with the backup contents, in a single transaction. */
export async function importBackup(db: OposDb, backup: Backup): Promise<void> {
  const tables = BACKUP_TABLES.map((t) => db.table(t));
  await db.transaction('rw', tables, async () => {
    for (const t of BACKUP_TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkAdd(backup.tables[t]);
    }
  });
}

/** Triggers a file download in the browser. */
export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
