import { useContext } from 'react';
import { CatalogContext } from '../content/catalogContext';
import type { Catalog } from '../content/catalog';

/** The catalog seen by the app: repository content plus imported questions and reviews. */
export function useCatalog(): Catalog {
  return useContext(CatalogContext);
}
