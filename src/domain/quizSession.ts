import type { PresentedQuestion } from './presentation';

export type Confidence = 'sure' | 'doubt' | 'guess';
export type FeedbackMode = 'immediate' | 'end';

export interface ItemAnswer {
  /** Original option index, or null for a blank answer. */
  chosen: number | null;
  confidence: Confidence;
  /** Time spent on the question in milliseconds. */
  ms: number;
}

export interface QuizState {
  items: PresentedQuestion[];
  feedback: FeedbackMode;
  index: number;
  /** Original option index currently selected for the current item (not committed yet). */
  selected: number | null;
  confidence: Confidence;
  /** In immediate mode: the current answer has been revealed and can no longer change. */
  revealed: boolean;
  answers: (ItemAnswer | undefined)[];
  startedAt: number;
  itemStartedAt: number;
  finished: boolean;
}

export type QuizAction =
  | { type: 'select'; displayIndex: number }
  | { type: 'blank' }
  | { type: 'confidence'; value: Confidence }
  | { type: 'next'; now: number }
  | { type: 'finish'; now: number };

export function createQuiz(
  items: PresentedQuestion[],
  feedback: FeedbackMode,
  now: number,
): QuizState {
  return {
    items,
    feedback,
    index: 0,
    selected: null,
    confidence: 'sure',
    revealed: false,
    answers: items.map(() => undefined),
    startedAt: now,
    itemStartedAt: now,
    finished: items.length === 0,
  };
}

function commit(state: QuizState, chosen: number | null, now: number): QuizState {
  const answers = state.answers.slice();
  answers[state.index] = { chosen, confidence: state.confidence, ms: now - state.itemStartedAt };
  return { ...state, answers };
}

function advance(state: QuizState, now: number): QuizState {
  const last = state.index >= state.items.length - 1;
  if (last) return { ...state, finished: true, revealed: false };
  return {
    ...state,
    index: state.index + 1,
    selected: null,
    confidence: 'sure',
    revealed: false,
    itemStartedAt: now,
  };
}

export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  if (state.finished) return state;
  const item = state.items[state.index];
  if (!item) return state;
  switch (action.type) {
    case 'select': {
      if (state.revealed) return state;
      const original = item.order[action.displayIndex];
      if (original === undefined) return state;
      return {
        ...state,
        selected: original,
        revealed: state.feedback === 'immediate',
      };
    }
    case 'blank': {
      if (state.revealed) return state;
      return { ...state, selected: null, revealed: state.feedback === 'immediate' };
    }
    case 'confidence':
      // Confidence must reflect what the user felt before seeing the correction.
      if (state.revealed) return state;
      return { ...state, confidence: action.value };
    case 'next': {
      // In immediate mode, "next" on an unanswered question reveals it as blank first.
      if (state.feedback === 'immediate' && !state.revealed) return { ...state, revealed: true };
      return advance(commit(state, state.selected, action.now), action.now);
    }
    case 'finish': {
      let s = state.answers[state.index] ? state : commit(state, state.selected, action.now);
      // Unvisited questions count as blank with no time spent.
      s = { ...s, answers: s.answers.map((a) => a ?? { chosen: null, confidence: 'sure', ms: 0 }) };
      return { ...s, finished: true, revealed: false };
    }
  }
}

export interface QuizSummary {
  total: number;
  correct: number;
  wrong: number;
  blank: number;
  totalMs: number;
}

export function isCorrect(item: PresentedQuestion, answer: ItemAnswer | undefined): boolean {
  return (
    answer?.chosen !== null &&
    answer?.chosen !== undefined &&
    answer.chosen === item.question.correct
  );
}

export function summarize(state: QuizState): QuizSummary {
  let correct = 0;
  let wrong = 0;
  let blank = 0;
  let totalMs = 0;
  state.items.forEach((item, i) => {
    const a = state.answers[i];
    totalMs += a?.ms ?? 0;
    if (!a || a.chosen === null) blank++;
    else if (a.chosen === item.question.correct) correct++;
    else wrong++;
  });
  return { total: state.items.length, correct, wrong, blank, totalMs };
}
