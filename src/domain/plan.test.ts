import { describe, expect, it } from 'vitest';
import { buildWeeklyPlan, moduleNeed, moduleShares, type PlanModule } from './plan';
import { activityByDay, averageMs, studyStreak } from './stats';

const mod = (
  moduleId: string,
  weight: number,
  accuracy: number | null,
  answered = 50,
): PlanModule => ({
  moduleId,
  name: moduleId.toUpperCase(),
  weight,
  accuracy,
  answered,
});

describe('moduleNeed and shares', () => {
  it('gives more weight to priority and to lower accuracy', () => {
    expect(moduleNeed(mod('a', 3, 0.9))).toBeLessThan(moduleNeed(mod('b', 3, 0.4)));
    expect(moduleNeed(mod('a', 1, 0.4))).toBeLessThan(moduleNeed(mod('b', 3, 0.4)));
  });
  it('treats modules with few answers as 50 % accuracy', () => {
    expect(moduleNeed(mod('a', 2, 1, 3))).toBe(moduleNeed(mod('b', 2, 0.5)));
  });
  it('shares add up to 1', () => {
    const s = moduleShares([mod('a', 3, 0.5), mod('b', 1, 0.2), mod('c', 0, 0.1)]);
    expect([...s.values()].reduce((x, y) => x + y, 0)).toBeCloseTo(1);
    expect(s.has('c')).toBe(false);
  });
});

describe('buildWeeklyPlan', () => {
  const modules = [mod('si', 3, 0.4), mod('bd', 3, 0.8), mod('sge', 1, 0.5)];
  const start = new Date(2026, 11, 7); // Monday

  it('creates seven days that respect the daily time', () => {
    const plan = buildWeeklyPlan({
      modules,
      failedCount: 10,
      dueCount: 5,
      daysLeft: 70,
      minutesPerDay: 90,
      start,
    });
    expect(plan).toHaveLength(7);
    for (const day of plan)
      expect(day.tasks.reduce((s, t) => s + t.minutes, 0)).toBeLessThanOrEqual(90);
    expect(plan.filter((d) => d.tasks.some((t) => t.kind === 'mock'))).toHaveLength(1);
    expect(plan[0]!.tasks.some((t) => t.kind === 'review')).toBe(true);
    expect(plan[0]!.tasks.some((t) => t.kind === 'errors')).toBe(true);
  });

  it('gives most practice time to the module with the greatest need', () => {
    const plan = buildWeeklyPlan({
      modules,
      failedCount: 0,
      dueCount: 0,
      daysLeft: 70,
      minutesPerDay: 90,
      start,
    });
    const minutes = new Map<string, number>();
    for (const d of plan)
      for (const t of d.tasks)
        if (t.kind === 'practice')
          minutes.set(t.moduleId, (minutes.get(t.moduleId) ?? 0) + t.minutes);
    expect(minutes.get('si')!).toBeGreaterThan(minutes.get('bd')!);
    expect(minutes.get('bd')!).toBeGreaterThan(minutes.get('sge') ?? 0);
  });

  it('shortens the plan when the exam is closer than a week', () => {
    expect(
      buildWeeklyPlan({
        modules,
        failedCount: 0,
        dueCount: 0,
        daysLeft: 3,
        minutesPerDay: 60,
        start,
      }),
    ).toHaveLength(3);
  });
});

describe('study streak and activity', () => {
  const today = new Date(2026, 11, 10, 12);
  const at = (d: number, h = 10) => new Date(2026, 11, d, h).toISOString();

  it('counts consecutive days ending today or yesterday', () => {
    expect(studyStreak([at(10), at(9), at(8), at(6)], today)).toBe(3);
    expect(studyStreak([at(9), at(8)], today)).toBe(2);
    expect(studyStreak([at(7)], today)).toBe(0);
    expect(studyStreak([], today)).toBe(0);
  });

  it('builds a per-day activity strip and averages times', () => {
    const strip = activityByDay([at(10), at(10, 18), at(8)], 3, today);
    expect(strip.map((d) => d.count)).toEqual([1, 0, 2]);
    expect(averageMs([1000, 0, 3000])).toBe(2000);
    expect(averageMs([])).toBeNull();
  });
});
