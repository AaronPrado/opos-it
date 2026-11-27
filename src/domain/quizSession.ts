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
  /** Only in "end" mode: jump to any question (answers can be revised). */
  | { type: 'goto'; index: number; now: number }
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

/** Stores the current selection. Time accumulates when a question is revisited. */
function commit(state: QuizState, chosen: number | null, now: number): QuizState {
  const answers = state.answers.slice();
  const previous = answers[state.index]?.ms ?? 0;
  answers[state.index] = {
    chosen,
    confidence: state.confidence,
    ms: previous + now - state.itemStartedAt,
  };
  return { ...state, answers };
}

function moveTo(state: QuizState, index: number, now: number): QuizState {
  const saved = state.answers[index];
  return {
    ...state,
    index,
    selected: saved?.chosen ?? null,
    confidence: saved?.confidence ?? 'sure',
    revealed: false,
    itemStartedAt: now,
  };
}

function advance(state: QuizState, now: number): QuizState {
  if (state.feedback === 'end') {
    // Next unanswered question after the current one, wrapping around; finish when none is left.
    const n = state.items.length;
    for (let step = 1; step <= n; step++) {
      const i = (state.index + step) % n;
      if (!state.answers[i]) return moveTo(state, i, now);
    }
    return state.index < n - 1 ? moveTo(state, state.index + 1, now) : finishAll(state);
  }
  const last = state.index >= state.items.length - 1;
  if (last) return { ...state, finished: true, revealed: false };
  return moveTo(state, state.index + 1, now);
}

function finishAll(state: QuizState): QuizState {
  // Unvisited questions count as blank with no time spent.
  const answers = state.answers.map(
    (a) => a ?? { chosen: null, confidence: 'sure' as const, ms: 0 },
  );
  return { ...state, answers, finished: true, revealed: false };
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
      // The answer can be changed (and its confidence set) until it is checked with "next".
      return { ...state, selected: original };
    }
    case 'blank': {
      // Immediate mode: "I don't know", reveals the answer as blank.
      // End mode: removes the current answer.
      if (state.revealed) return state;
      return { ...state, selected: null, revealed: state.feedback === 'immediate' };
    }
    case 'confidence':
      // Confidence must reflect what the user felt before seeing the correction.
      if (state.revealed) return state;
      return { ...state, confidence: action.value };
    case 'next': {
      // Immediate mode: the first "next" checks the chosen answer; with nothing chosen it does
      // nothing (skipping is an explicit "blank").
      if (state.feedback === 'immediate' && !state.revealed) {
        return state.selected === null ? state : { ...state, revealed: true };
      }
      return advance(commit(state, state.selected, action.now), action.now);
    }
    case 'goto': {
      if (state.feedback !== 'end' || action.index === state.index) return state;
      if (action.index < 0 || action.index >= state.items.length) return state;
      return moveTo(commit(state, state.selected, action.now), action.index, action.now);
    }
    case 'finish': {
      const committed =
        state.feedback === 'immediate' && state.answers[state.index]
          ? state
          : commit(state, state.selected, action.now);
      return finishAll(committed);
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

/** Questions without an answer, counting the current selection as answered. */
export function unansweredCount(state: QuizState): number {
  return state.items.filter((_, i) =>
    i === state.index
      ? state.selected === null
      : !state.answers[i] || state.answers[i]!.chosen === null,
  ).length;
}

/** Label of the main action for the current state. */
export function primaryActionLabel(state: QuizState): 'Corregir' | 'Siguiente' | 'Terminar' {
  if (state.feedback === 'immediate' && !state.revealed) return 'Corregir';
  const isLast = state.index === state.items.length - 1;
  const others = state.answers.filter((a, i) => a && i !== state.index).length;
  if (isLast && (state.feedback === 'immediate' || others >= state.items.length - 1))
    return 'Terminar';
  return 'Siguiente';
}
