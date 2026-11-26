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
