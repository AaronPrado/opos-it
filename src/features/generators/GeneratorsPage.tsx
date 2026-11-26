import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { GENERATORS } from '../../generators';
import { catalog } from '../../content/appCatalog';
import { db } from '../../data/db';

export function GeneratorsPage() {
  const attempts = useLiveQuery(() => db.exercises.toArray(), [], []);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Ejercicios</h1>
      <p className="muted">
        Ejercicios infinitos generados sin IA, con la solución paso a paso. Cada ejercicio tiene una
        semilla: con la misma semilla se obtiene exactamente el mismo enunciado.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {GENERATORS.map((g) => {
          const mine = attempts.filter((a) => a.kind === g.id);
          const ok = mine.filter((a) => a.correct).length;
          return (
            <li key={g.id} className="card flex flex-col gap-2">
              <h2 className="font-semibold">{g.name}</h2>
              <p className="muted flex-1">{g.description}</p>
              <p className="muted">
                {g.moduleId ? catalog.modulesById.get(g.moduleId)?.name : 'Psicotécnico'} ·{' '}
                {mine.length ? `${ok} de ${mine.length} correctos` : 'Sin intentos'}
              </p>
              <Link to={`/ejercicios/${g.id}`} className="btn btn-primary self-start">
                Practicar
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
