import type { Penalty } from '../schemas/content';
import type { Confidence, QuizState } from './quizSession';

export interface ScoredItem {
  /** Number of options shown for this question. */
  optionCount: number;
  /** null = blank. */
  chosen: number | null;
  correctIndex: number;
  confidence: Confidence;
}

export interface Score {
  total: number;
  correct: number;
  wrong: number;
  blank: number;
  /** Net points: correct minus penalties. Can be negative. */
  net: number;
  /** Net score on a 0–10 scale (clamped at 0). */
  score10: number;
  /** Net score on the exam scale, e.g. 0–20 (clamped at 0). */
  scaled: number;
  maxPoints: number;
}

/** Points subtracted for one wrong answer, given the number of options shown. */
export function penaltyPerWrong(penalty: Penalty, optionCount: number): number {
  switch (penalty.type) {
    case 'none':
      return 0;
    case 'standard':
      return optionCount > 1 ? 1 / (optionCount - 1) : 0;
    case 'custom':
      return penalty.value;
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeScore(
  items: readonly ScoredItem[],
  penalty: Penalty,
  maxPoints = 20,
): Score {
  let correct = 0;
  let wrong = 0;
  let blank = 0;
  let net = 0;
  for (const it of items) {
    if (it.chosen === null) blank++;
    else if (it.chosen === it.correctIndex) {
      correct++;
      net += 1;
    } else {
      wrong++;
      net -= penaltyPerWrong(penalty, it.optionCount);
    }
  }
  const total = items.length;
  const ratio = total ? Math.max(0, net) / total : 0;
  return {
    total,
    correct,
    wrong,
    blank,
    net: round2(net),
    score10: round2(ratio * 10),
    scaled: round2(ratio * maxPoints),
    maxPoints,
  };
}

export interface BlankScenario {
  label: string;
  /** Confidence levels that would have been left blank. */
  blanked: Confidence[];
  score: Score;
  /** Difference with the actual score on the exam scale. */
  delta: number;
  affected: number;
}

/**
 * "Blank strategy": the score had the user left blank the answers marked with
 * the given confidence levels.
 */
export function blankStrategy(
  items: readonly ScoredItem[],
  penalty: Penalty,
  maxPoints = 20,
): { actual: Score; scenarios: BlankScenario[] } {
  const actual = computeScore(items, penalty, maxPoints);
  const variants: { label: string; blanked: Confidence[] }[] = [
    { label: 'Dejando en blanco las marcadas «a ciegas»', blanked: ['guess'] },
    { label: 'Dejando en blanco las marcadas «dudo» y «a ciegas»', blanked: ['doubt', 'guess'] },
  ];
  const scenarios = variants.map(({ label, blanked }) => {
    let affected = 0;
    const changed = items.map((it) => {
      if (it.chosen !== null && blanked.includes(it.confidence)) {
        affected++;
        return { ...it, chosen: null };
      }
      return it;
    });
    const score = computeScore(changed, penalty, maxPoints);
    return { label, blanked, score, affected, delta: round2(score.scaled - actual.scaled) };
  });
  return { actual, scenarios };
}

export interface ConfidenceStats {
  confidence: Confidence;
  answered: number;
  correct: number;
  wrong: number;
}

/** Accuracy by confidence level, to check whether "dudo" answers are worth risking. */
export function confidenceBreakdown(items: readonly ScoredItem[]): ConfidenceStats[] {
  return (['sure', 'doubt', 'guess'] as const).map((confidence) => {
    const answered = items.filter((i) => i.chosen !== null && i.confidence === confidence);
    const correct = answered.filter((i) => i.chosen === i.correctIndex).length;
    return { confidence, answered: answered.length, correct, wrong: answered.length - correct };
  });
}

/** Converts a finished quiz into scoring items. */
export function toScoredItems(state: QuizState): ScoredItem[] {
  return state.items.map((item, i) => {
    const a = state.answers[i];
    return {
      optionCount: item.order.length,
      chosen: a?.chosen ?? null,
      correctIndex: item.question.correct,
      confidence: a?.confidence ?? 'sure',
    };
  });
}
