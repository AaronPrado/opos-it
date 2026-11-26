export interface PlanModule {
  moduleId: string;
  name: string;
  /** Weight from the profile priority. */
  weight: number;
  /** Correct / (correct + wrong), null when not enough data. */
  accuracy: number | null;
  answered: number;
}

export interface PlanInput {
  modules: readonly PlanModule[];
  failedCount: number;
  dueCount: number;
  daysLeft: number;
  minutesPerDay: number;
  /** First day of the plan. */
  start: Date;
  /** 0 = Sunday … 6 = Saturday. Day for the weekly mock exam. */
  mockDay?: number;
}

export type PlanTask =
  | { kind: 'review'; minutes: number; count: number }
  | { kind: 'errors'; minutes: number; count: number }
  | { kind: 'mock'; minutes: number }
  | { kind: 'practice'; minutes: number; moduleId: string; name: string; questions: number };

export interface PlanDay {
  date: Date;
  tasks: PlanTask[];
}

/** Minimum answers in a module before its accuracy is trusted. */
export const MIN_ANSWERS = 10;
const UNKNOWN_ACCURACY = 0.5;
const SECONDS_PER_QUESTION = 75;

/**
 * Study need of each module: priority weight times (1 + error rate). Modules with
 * few answers are treated as 50 % accuracy so they are not neglected.
 */
export function moduleNeed(m: PlanModule): number {
  const acc = m.answered >= MIN_ANSWERS && m.accuracy !== null ? m.accuracy : UNKNOWN_ACCURACY;
  return m.weight * (1 + (1 - acc));
}

/** Share of the study time for each module (sums to 1). */
export function moduleShares(modules: readonly PlanModule[]): Map<string, number> {
  const needs = modules.map((m) => [m.moduleId, moduleNeed(m)] as const).filter(([, n]) => n > 0);
  const total = needs.reduce((s, [, n]) => s + n, 0);
  return new Map(needs.map(([id, n]) => [id, total ? n / total : 0]));
}

/**
 * Seven-day plan. Every day: spaced repetition if there is a queue and the errors exam
 * if the failed list is not empty; one weekly mock exam; the rest of the time goes to
 * practice, rotating modules so that each gets time in proportion to its need.
 */
export function buildWeeklyPlan(input: PlanInput): PlanDay[] {
  const { modules, minutesPerDay, start } = input;
  const mockDay = input.mockDay ?? 6;
  const shares = moduleShares(modules);
  const byId = new Map(modules.map((m) => [m.moduleId, m]));
  const days = Math.max(1, Math.min(7, input.daysLeft > 0 ? input.daysLeft : 7));
  // Credits: minutes each module should get this week; consumed greedily day by day.
  const credit = new Map([...shares].map(([id, s]) => [id, s * minutesPerDay * days]));
  const plan: PlanDay[] = [];

  for (let i = 0; i < days; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const tasks: PlanTask[] = [];
    let left = minutesPerDay;
    if (date.getDay() === mockDay && minutesPerDay >= 60) {
      const minutes = Math.min(60, left);
      tasks.push({ kind: 'mock', minutes });
      left -= minutes;
    }
    if (input.dueCount > 0 && left > 0) {
      const minutes = Math.min(15, left);
      tasks.push({ kind: 'review', minutes, count: input.dueCount });
      left -= minutes;
    }
    if (input.failedCount > 0 && left > 0 && i % 2 === 0) {
      const minutes = Math.min(20, left);
      tasks.push({ kind: 'errors', minutes, count: Math.min(20, input.failedCount) });
      left -= minutes;
    }
    // Up to two practice blocks per day for the modules with the most pending credit.
    const ranked = [...credit].filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]);
    const blocks = ranked.slice(0, left >= 45 ? 2 : 1);
    const blockMinutes = blocks.length ? Math.floor(left / blocks.length) : 0;
    for (const [id] of blocks) {
      if (blockMinutes < 10) break;
      const m = byId.get(id)!;
      tasks.push({
        kind: 'practice',
        minutes: blockMinutes,
        moduleId: id,
        name: m.name,
        questions: Math.max(5, Math.round((blockMinutes * 60) / SECONDS_PER_QUESTION)),
      });
      credit.set(id, credit.get(id)! - blockMinutes);
    }
    plan.push({ date, tasks });
  }
  return plan;
}
