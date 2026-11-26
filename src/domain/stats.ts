export interface AnswerLike {
  moduleId: string;
  topicId: string;
  questionId: string;
  chosen: number | null;
  correct: boolean;
}

export interface Accuracy {
  answered: number;
  correct: number;
  wrong: number;
  blank: number;
  /** correct / (correct + wrong), or null when nothing was answered. */
  rate: number | null;
}

const empty = (): Accuracy => ({ answered: 0, correct: 0, wrong: 0, blank: 0, rate: null });

function add(acc: Accuracy, a: AnswerLike) {
  acc.answered++;
  if (a.chosen === null) acc.blank++;
  else if (a.correct) acc.correct++;
  else acc.wrong++;
  const decided = acc.correct + acc.wrong;
  acc.rate = decided ? acc.correct / decided : null;
}

export interface AccuracyIndex {
  byModule: Map<string, Accuracy>;
  /** Key "moduleId/topicId". */
  byTopic: Map<string, Accuracy>;
}

export function accuracyIndex(answers: readonly AnswerLike[]): AccuracyIndex {
  const byModule = new Map<string, Accuracy>();
  const byTopic = new Map<string, Accuracy>();
  for (const a of answers) {
    const mk = a.moduleId;
    const tk = `${a.moduleId}/${a.topicId}`;
    if (!byModule.has(mk)) byModule.set(mk, empty());
    if (!byTopic.has(tk)) byTopic.set(tk, empty());
    add(byModule.get(mk)!, a);
    add(byTopic.get(tk)!, a);
  }
  return { byModule, byTopic };
}

export const formatRate = (rate: number | null) =>
  rate === null ? '—' : `${Math.round(rate * 100)} %`;

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Consecutive days with activity ending today (or yesterday, so the streak is not
 * lost before studying today).
 */
export function studyStreak(timestamps: readonly string[], today = new Date()): number {
  const days = new Set(timestamps.map((t) => dayKey(new Date(t))));
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Days with activity in the last `n` days, oldest first (for a small activity strip). */
export function activityByDay(
  timestamps: readonly string[],
  n: number,
  today = new Date(),
): { day: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const t of timestamps) {
    const k = dayKey(new Date(t));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const out: { day: string; count: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    out.push({ day: dayKey(d), count: counts.get(dayKey(d)) ?? 0 });
  }
  return out;
}

export function averageMs(values: readonly number[]): number | null {
  const valid = values.filter((v) => v > 0);
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}
