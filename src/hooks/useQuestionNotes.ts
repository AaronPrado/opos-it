import { useEffect, useState } from 'react';
import { hasStoredSession, loadQuestionNotes, remoteConfigured } from '../data/remote';
import type { QuestionNote } from '../domain/notes';

const NONE: readonly QuestionNote[] = [];

/**
 * Excerpts of the private notes that explain a question. Without Supabase configured or
 * without a session in this browser it downloads nothing (and supabase-js is not loaded); the
 * excerpts file is downloaded once per user and shared by every question.
 */
export function useQuestionNotes(questionId: string): readonly QuestionNote[] {
  const [loaded, setLoaded] = useState<{ id: string; notes: readonly QuestionNote[] } | null>(null);
  useEffect(() => {
    if (!remoteConfigured || !hasStoredSession()) return;
    let alive = true;
    loadQuestionNotes().then(
      (all) => alive && setLoaded({ id: questionId, notes: all.get(questionId) ?? NONE }),
      // Optional extra: without the excerpts the button simply does not appear.
      () => alive && setLoaded({ id: questionId, notes: NONE }),
    );
    return () => {
      alive = false;
    };
  }, [questionId]);
  return loaded?.id === questionId ? loaded.notes : NONE;
}
