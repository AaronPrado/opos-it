import { z } from 'zod';
import { PenaltySchema, PrioritySchema } from '../schemas/content';

export const MockConfigSchema = z.object({
  questionCount: z.number().int().min(1).max(500),
  minutes: z.number().int().min(1).max(600),
  optionsPerQuestion: z.union([z.literal(3), z.literal(4)]),
  penalty: PenaltySchema,
  moduleIds: z.array(z.string()),
  statuses: z.array(z.enum(['unverified', 'verified', 'discarded'])),
});
export type MockConfig = z.infer<typeof MockConfigSchema>;
import type { OposDb } from './db';

export const AppSettingsSchema = z.object({
  activeProfileId: z.string().default('navantia-4631'),
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  shuffleOptions: z.boolean().default(true),
  /** Per profile: exam date chosen by the user (ISO date). */
  examDateOverrides: z.record(z.string(), z.iso.date()).default({}),
  /** Blank answers are added to the failed list. */
  blankCountsAsFail: z.boolean().default(false),
  /** Consecutive correct answers in the errors exam needed to leave the failed list. */
  errorsExitStreak: z.number().int().min(1).max(10).default(2),
  /** Per profile: last mock configuration used. */
  mockConfigs: z.record(z.string(), MockConfigSchema).default({}),
  /** Name shown on question reviews. */
  reviewerName: z.string().max(60).default(''),
  /** Study minutes per day used by the weekly plan. */
  minutesPerDay: z.number().int().min(15).max(600).default(90),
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
