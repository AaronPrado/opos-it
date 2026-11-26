import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { LANG_LABEL, paperExercises, sqlContent } from '../../content/codeCatalog';
import { db } from '../../data/db';

const DIFFICULTY = ['', 'básica', 'media', 'alta'];

export default function CodePage() {
  const sqlAttempts = useLiveQuery(
    () => db.exercises.where('kind').equals('sql').toArray(),
    [],
    [],
  );
  const paper = useLiveQuery(() => db.paperAttempts.toArray(), [], []);
  const solved = new Set(sqlAttempts.filter((a) => a.correct).map((a) => a.variant));
  const lastScore = (id: string) => {
    const mine = paper.filter((p) => p.exerciseId === id).sort((a, b) => b.at.localeCompare(a.at));
    return mine[0] ? `${mine[0].total}/${mine[0].max}` : null;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Práctica de código</h1>
      <p className="muted">
        Para la prueba práctica de la fase 2. Las consultas SQL se ejecutan en el navegador con
        SQLite y se corrigen comparando el resultado, no el texto. Java y C++ se practican en «modo
        papel»: sin autocompletado ni ejecución, con tiempo y una rúbrica de autoevaluación.
      </p>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">SQL</h2>
        {sqlContent.schemas.map((schema) => (
          <div key={schema.id} className="card space-y-2">
            <h3 className="font-semibold">
              {schema.name} <span className="muted font-normal">· {schema.description}</span>
            </h3>
            <ul className="space-y-1">
              {sqlContent.exercises
                .filter((e) => e.schemaId === schema.id)
                .map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <Link
                      to={`/codigo/sql/${e.id}`}
                      className="text-blue-700 underline dark:text-blue-400"
                    >
                      {e.title}
                    </Link>
                    <span className="muted">dificultad {DIFFICULTY[e.difficulty]}</span>
                    {solved.has(e.id) && (
                      <span className="text-green-700 dark:text-green-400">Resuelto</span>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>

      {(['java', 'cpp'] as const).map((lang) => (
        <section key={lang} className="space-y-3">
          <h2 className="text-lg font-semibold">{LANG_LABEL[lang]} en modo papel</h2>
          <ul className="card space-y-1">
            {paperExercises
              .filter((e) => e.lang === lang)
              .map((e) => {
                const score = lastScore(e.id);
                return (
                  <li key={e.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <Link
                      to={`/codigo/papel/${e.id}`}
                      className="text-blue-700 underline dark:text-blue-400"
                    >
                      {e.title}
                    </Link>
                    <span className="muted">
                      {e.topics.join(', ')} · {e.minutes} min
                    </span>
                    {score && <span>Última nota: {score}</span>}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
