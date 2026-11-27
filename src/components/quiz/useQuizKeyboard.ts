import { useEffect, type Dispatch } from 'react';
import type { FeedbackMode, QuizAction } from '../../domain/quizSession';
import { useLatest } from '../../hooks/useLatest';

/** Global shortcuts for a quiz: 1-4, B, S/D/C, Enter and (corrected at the end) left arrow. */
export function useQuizKeyboard(
  dispatch: Dispatch<QuizAction>,
  feedback: FeedbackMode,
  index: number,
) {
  const current = useLatest(index);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const k = e.key.toLowerCase();
      if (/^[1-4]$/.test(k)) dispatch({ type: 'select', displayIndex: Number(k) - 1 });
      else if (k === 'b') dispatch({ type: 'blank' });
      else if (k === 's') dispatch({ type: 'confidence', value: 'sure' });
      else if (k === 'd') dispatch({ type: 'confidence', value: 'doubt' });
      else if (k === 'c') dispatch({ type: 'confidence', value: 'guess' });
      else if (k === 'enter') dispatch({ type: 'next', now: Date.now() });
      else if (k === 'arrowleft' && feedback === 'end')
        dispatch({ type: 'goto', index: current.current - 1, now: Date.now() });
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, feedback, current]);
}
