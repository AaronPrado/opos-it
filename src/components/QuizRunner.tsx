import { useEffect, useReducer, useRef } from 'react';
import { Markdown } from './Markdown';
import {
  createQuiz,
  quizReducer,
  type FeedbackMode,
  type ItemAnswer,
  type QuizState,
} from '../domain/quizSession';
import type { PresentedQuestion } from '../domain/presentation';
import { useLatest } from '../hooks/useLatest';
import { QuizHeader } from './quiz/QuizHeader';
import { OptionList } from './quiz/OptionList';
import { ConfidenceControl } from './quiz/ConfidenceControl';
import { AnswerFeedback } from './quiz/AnswerFeedback';
import { QuizActions } from './quiz/QuizActions';
import { useQuizKeyboard } from './quiz/useQuizKeyboard';

export interface QuizRunnerProps {
  items: PresentedQuestion[];
  feedback: FeedbackMode;
  /**
   * Immediate mode only: called once per committed answer, so progress is saved even if
   * the user leaves. In "end" mode answers can be revised, so callers store them on finish.
   */
  onAnswer?: (item: PresentedQuestion, answer: ItemAnswer) => void;
  onFinish: (state: QuizState) => void;
  title?: string;
  /** Epoch ms. When reached, the quiz finishes automatically. */
  deadline?: number;
  /** Resume a quiz saved earlier (answers already reported are not reported again). */
  initialState?: QuizState;
  /** Called after every change, e.g. to save the quiz so it can be resumed. */
  onStateChange?: (state: QuizState) => void;
  /**
   * When resuming: indexes whose answers are confirmed stored. Other committed answers are
   * reported again (a reload can interrupt a pending write). Defaults to every committed answer.
   */
  recordedIndexes?: number[];
}

/**
 * Runs a quiz: state lives in a pure reducer (src/domain/quizSession.ts); this component
 * reports answers, saves progress, handles the keyboard and lays out the pieces.
 */
export function QuizRunner({
  items,
  feedback,
  onAnswer,
  onFinish,
  title,
  deadline,
  initialState,
  onStateChange,
  recordedIndexes,
}: QuizRunnerProps) {
  const [state, dispatch] = useReducer(
    quizReducer,
    undefined,
    () => initialState ?? createQuiz(items, feedback, Date.now()),
  );
  // Answers already committed before a resume were reported then; do not report them twice.
  const reported = useRef(
    new Set<number>(
      recordedIndexes ?? (initialState?.answers ?? []).flatMap((a, i) => (a ? [i] : [])),
    ),
  );
  const finished = useRef(false);
  const callbacks = useLatest({ onAnswer, onFinish, onStateChange });

  useEffect(() => {
    if (!state.finished) callbacks.current.onStateChange?.(state);
  }, [state, callbacks]);

  // Report committed answers once (immediate mode) and the end of the quiz.
  useEffect(() => {
    if (state.feedback === 'immediate') {
      state.answers.forEach((a, i) => {
        const item = state.items[i];
        if (a && item && !reported.current.has(i)) {
          reported.current.add(i);
          callbacks.current.onAnswer?.(item, a);
        }
      });
    }
    if (state.finished && !finished.current) {
      finished.current = true;
      callbacks.current.onFinish(state);
    }
  }, [state, callbacks]);

  // Closing the tab in the middle of a test: ask first (the quiz can also be resumed).
  useEffect(() => {
    if (state.finished) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state.finished]);

  useQuizKeyboard(dispatch, feedback, state.index);

  if (state.finished) return null;
  const item = state.items[state.index]!;
  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24 sm:pb-0">
      <QuizHeader state={state} dispatch={dispatch} title={title} deadline={deadline} />
      <section className="card text-[1.05rem] leading-relaxed" aria-label="Enunciado">
        <Markdown>{item.question.stem}</Markdown>
      </section>
      <OptionList state={state} dispatch={dispatch} />
      <ConfidenceControl value={state.confidence} locked={state.revealed} dispatch={dispatch} />
      {state.feedback === 'immediate' && state.revealed && (
        <AnswerFeedback item={item} selected={state.selected} />
      )}
      <QuizActions state={state} dispatch={dispatch} />
    </div>
  );
}
