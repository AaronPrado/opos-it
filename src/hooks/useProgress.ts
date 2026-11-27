import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import type { FailedEntry } from '../domain/failedList';
import { dueCards, type LeitnerCard } from '../domain/leitner';
import { useCatalog } from './useCatalog';

const NO_FAILED: FailedEntry[] = [];
const NO_CARDS: LeitnerCard[] = [];

/** Failed list, restricted to questions that still exist and are not discarded. */
export function useFailed(): FailedEntry[] {
  const catalog = useCatalog();
  const all = useLiveQuery(() => db.failed.toArray(), [], NO_FAILED);
  // Memoised so consumers get a stable array between renders.
  return useMemo(
    () =>
      all.filter((e) => {
        const q = catalog.questionsById.get(e.questionId);
        return q && q.status !== 'discarded';
      }),
    [all, catalog],
  );
}

export function useLeitnerCards(): LeitnerCard[] {
  return useLiveQuery(() => db.leitner.toArray(), [], NO_CARDS);
}

/** Cards due today that still exist in the catalog. */
export function useDueCards(): LeitnerCard[] {
  const catalog = useCatalog();
  const cards = useLeitnerCards();
  return useMemo(
    () =>
      dueCards(
        cards.filter((c) => {
          const q = catalog.questionsById.get(c.questionId);
          return q && q.status !== 'discarded';
        }),
        new Date(),
      ),
    [cards, catalog],
  );
}
