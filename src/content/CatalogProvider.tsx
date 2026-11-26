import { useMemo, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type LocalQuestion, type StoredReview } from '../data/db';
import { catalog as baseCatalog } from './appCatalog';
import { CatalogContext } from './catalogContext';
import { mergeCatalog } from './overlay';

const NO_QUESTIONS: LocalQuestion[] = [];
const NO_REVIEWS: StoredReview[] = [];

export function CatalogProvider({ children }: { children: ReactNode }) {
  const imported = useLiveQuery(() => db.localQuestions.toArray(), [], NO_QUESTIONS);
  const reviews = useLiveQuery(() => db.reviews.toArray(), [], NO_REVIEWS);
  const catalog = useMemo(
    () =>
      mergeCatalog(
        baseCatalog,
        imported.map((q) => q.question),
        reviews,
      ),
    [imported, reviews],
  );
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>;
}
