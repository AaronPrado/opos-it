import { z } from 'zod';
import { PrioritySchema } from '../schemas/content';
import type { OposDb } from './db';

export const AppSettingsSchema = z.object({
  activeProfileId: z.string().default('navantia-4631'),
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  shuffleOptions: z.boolean().default(true),
  /** Per profile: exam date chosen by the user (ISO date). */
  examDateOverrides: z.record(z.string(), z.iso.date()).default({}),
  /** Per profile and module: user priority. */
  priorityOverrides: z.record(z.string(), z.record(z.string(), PrioritySchema)).default({}),
});
export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = AppSettingsSchema.parse({});
const KEY = 'app';

/** Parses stored settings, falling back to defaults for missing or invalid fields. */
export function parseSettings(raw: unknown): AppSettings {
  const result = AppSettingsSchema.safeParse(raw ?? {});
  return result.success ? result.data : DEFAULT_SETTINGS;
}

export async function loadSettings(db: OposDb): Promise<AppSettings> {
  return parseSettings((await db.settings.get(KEY))?.value);
}

export async function updateSettings(
  db: OposDb,
  patch: (current: AppSettings) => AppSettings,
): Promise<AppSettings> {
  return db.transaction('rw', db.settings, async () => {
    const next = AppSettingsSchema.parse(patch(await loadSettings(db)));
    await db.settings.put({ key: KEY, value: next });
    return next;
  });
}
