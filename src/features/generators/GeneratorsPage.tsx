import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { GENERATORS } from '../../generators';
import { catalog } from '../../content/appCatalog';
import { db } from '../../data/db';

/** Stable default while the live query loads. */
const NONE: never[] = [];

export function GeneratorsPage() {
  const attempts = useLiveQuery(() => db.exercises.toArray(), [], NONE);
  return (
    <div className="space-y-4">
      <h1 className="page-title">Ejercicios</h1>
      <p className="page-lead">
        Ejercicios infinitos generados sin IA, con la solución paso a paso. Cada ejercicio tiene una
        semilla: con la misma semilla se obtiene exactamente el mismo enunciado.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {GENERATORS.map((g) => {
          const mine = attempts.filter((a) => a.kind === g.id);
          const ok = mine.filter((a) => a.correct).length;
          return (
            <li key={g.id}>
              <Link
                to={`/ejercicios/${g.id}`}
                className="card card-link flex h-full flex-col gap-2"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="font-semibold">{g.name}</span>
                  <span className="badge shrink-0">
                    {g.moduleId ? catalog.modulesById.get(g.moduleId)?.name : 'Psicotécnico'}
                  </span>
                </span>
                <span className="muted flex-1">{g.description}</span>
                <span className="num text-sm text-slate-500 dark:text-slate-400">
                  {mine.length ? `${ok} de ${mine.length} correctos` : 'Sin intentos'}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
