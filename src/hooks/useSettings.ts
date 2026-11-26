import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import {
  DEFAULT_SETTINGS,
  parseSettings,
  updateSettings,
  type AppSettings,
} from '../data/settings';
import { catalog } from '../content/appCatalog';

export function useSettings(): AppSettings {
  return useLiveQuery(
    async () => parseSettings((await db.settings.get('app'))?.value),
    [],
    DEFAULT_SETTINGS,
  );
}

export const saveSettings = (patch: (s: AppSettings) => AppSettings) => updateSettings(db, patch);

/** Active exam profile, falling back to the first one if the stored id no longer exists. */
export function useActiveProfile() {
  const settings = useSettings();
  const exam = catalog.examsById.get(settings.activeProfileId) ?? catalog.exams[0]!;
  const examDate = settings.examDateOverrides[exam.id] ?? exam.examDate;
  const priorityOverrides = settings.priorityOverrides[exam.id] ?? {};
  return { settings, exam, examDate, priorityOverrides };
}
