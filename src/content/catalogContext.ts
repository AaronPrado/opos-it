import { createContext } from 'react';
import type { Catalog } from './catalog';
import { catalog as baseCatalog } from './appCatalog';

/** Catalog with imported questions and reviews applied. Defaults to the repository content. */
export const CatalogContext = createContext<Catalog>(baseCatalog);
