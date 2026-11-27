import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { LANG_LABEL, paperExercises, sqlContent } from '../../content/codeCatalog';
import { db } from '../../data/db';

/** Stable default while the live query loads. */
const NONE: never[] = [];

const DIFFICULTY = ['', 'Básica', 'Media', 'Alta'];

function Row({
  to,
  title,
  detail,
  status,
}: {
  to: string;
  title: string;
  detail: string;
  status?: { text: string; tone: 'success' | 'neutral' };
}) {
  return (
    <li>
      <Link
        to={to}
        className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
      >
        <span className="flex-1">
          <span className="block font-medium">{title}</span>
          <span className="muted">{detail}</span>
        </span>
        {status && (
          <span className={`badge ${status.tone === 'success' ? 'badge-success' : ''}`}>
            {status.text}
          </span>
        )}
        <span aria-hidden className="text-slate-400">
          &rsaquo;
        </span>
      </Link>
    </li>
  );
}

export default function CodePage() {
  const sqlAttempts = useLiveQuery(
    () => db.exercises.where('kind').equals('sql').toArray(),
    [],
    [],
  );
  const paper = useLiveQuery(() => db.paperAttempts.toArray(), [], NONE);
  const solved = new Set(sqlAttempts.filter((a) => a.correct).map((a) => a.variant));
  const lastScore = (id: string) => {
    const mine = paper.filter((p) => p.exerciseId === id).sort((a, b) => b.at.localeCompare(a.at));
    return mine[0] ? `${mine[0].total}/${mine[0].max}` : null;
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="page-title">Práctica de código</h1>
        <p className="page-lead">
          Para la prueba práctica de la fase 2. Las consultas SQL se ejecutan en el navegador con
          SQLite y se corrigen comparando el resultado, no el texto. Java y C++ se practican en
          «modo papel»: sin autocompletado ni ejecución, con tiempo y una rúbrica de autoevaluación.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="section-title">
          SQL{' '}
          <span className="muted font-normal">
            · {sqlContent.exercises.length} ejercicios, {solved.size} resueltos
          </span>
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {sqlContent.schemas.map((schema) => (
            <div key={schema.id} className="card">
              <h3 className="font-semibold">{schema.name}</h3>
              <p className="muted mt-0.5">{schema.description}</p>
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {sqlContent.exercises
                  .filter((e) => e.schemaId === schema.id)
                  .map((e) => (
                    <Row
                      key={e.id}
                      to={`/codigo/sql/${e.id}`}
                      title={e.title}
                      detail={`Dificultad ${DIFFICULTY[e.difficulty]!.toLowerCase()}`}
                      status={solved.has(e.id) ? { text: 'Resuelto', tone: 'success' } : undefined}
                    />
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {(['java', 'cpp'] as const).map((lang) => (
          <section key={lang} className="card">
            <h2 className="section-title">{LANG_LABEL[lang]} en modo papel</h2>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {paperExercises
                .filter((e) => e.lang === lang)
                .map((e) => {
                  const score = lastScore(e.id);
                  return (
                    <Row
                      key={e.id}
                      to={`/codigo/papel/${e.id}`}
                      title={e.title}
                      detail={`${e.topics.join(', ')} · ${e.minutes} min`}
                      status={score ? { text: `Última nota ${score}`, tone: 'neutral' } : undefined}
                    />
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
