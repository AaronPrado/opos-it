import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { schemaSql, sqlContent } from '../../content/codeCatalog';
import { compareResults, type CompareOutcome } from '../../domain/sqlCompare';
import { Markdown } from '../../components/Markdown';
import { CodeEditor } from '../../components/CodeEditor';
import { ResultTable } from '../../components/ResultTable';
import { db } from '../../data/db';
import { recordExercise } from '../../data/progress';
import { runOnSchema, type RunOutcome } from './sqlEngine';

export default function SqlExercisePage() {
  const { id = '' } = useParams();
  const exercise = sqlContent.exercises.find((e) => e.id === id);
  const [query, setQuery] = useState('');
  const [run, setRun] = useState<RunOutcome | null>(null);
  const [check, setCheck] = useState<CompareOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  /** Solution opened before solving it: later correct checks do not mark it as solved. */
  const [peeked, setPeeked] = useState(false);
  const [solved, setSolved] = useState(false);

  if (!exercise)
    return (
      <p>
        Ejercicio no encontrado. <Link to="/codigo">Volver</Link>
      </p>
    );
  const schema = sqlContent.schemas.find((s) => s.id === exercise.schemaId)!;
  const source = schemaSql.get(exercise.schemaId) ?? '';
  const index = sqlContent.exercises.indexOf(exercise);
  const next = sqlContent.exercises[index + 1];

  async function execute(compare: boolean) {
    if (!query.trim() || !exercise) return;
    setBusy(true);
    const mine = await runOnSchema(source, query);
    setRun(mine);
    if (compare) {
      const expected = await runOnSchema(source, exercise.solution);
      const outcome = mine.result
        ? compareResults(expected.result!, mine.result, exercise.orderMatters)
        : { ok: false, reason: 'La consulta tiene errores.' };
      setCheck(outcome);
      if (outcome.ok && !peeked) setSolved(true);
      await recordExercise(db, {
        kind: 'sql',
        variant: exercise.id,
        seed: 0,
        correct: outcome.ok && !peeked,
      });
    } else setCheck(null);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <p>
        <Link to="/codigo" className="link">
          Práctica de código
        </Link>
      </p>
      <h1 className="page-title">{exercise.title}</h1>
      <div className="card space-y-2">
        <Markdown>{exercise.prompt}</Markdown>
        <p className="muted">
          Esquema {schema.name}.{' '}
          {exercise.orderMatters
            ? 'El orden de las filas cuenta.'
            : 'El orden de las filas no cuenta.'}{' '}
          Los nombres de las columnas no importan, pero sí su número y su orden.
        </p>
      </div>
      <details className="card">
        <summary className="label cursor-pointer">
          Ver el esquema y los datos ({schema.name})
        </summary>
        <Markdown>{'```sql\n' + source.trim() + '\n```'}</Markdown>
      </details>

      <CodeEditor
        label="Consulta SQL"
        value={query}
        onChange={setQuery}
        rows={8}
        onSubmit={() => void execute(false)}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn"
          disabled={busy || !query.trim()}
          onClick={() => void execute(false)}
        >
          Ejecutar <span className="kbd">Ctrl+Intro</span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !query.trim()}
          onClick={() => void execute(true)}
        >
          Comprobar
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (!showSolution && !solved) setPeeked(true);
            setShowSolution((s) => !s);
          }}
        >
          {showSolution
            ? 'Ocultar solución'
            : solved
              ? 'Ver solución'
              : 'Ver solución (no contará como resuelto)'}
        </button>
        {next && (
          <Link
            to={`/codigo/sql/${next.id}`}
            className="btn ml-auto"
            onClick={() => {
              setQuery('');
              setRun(null);
              setCheck(null);
              setShowSolution(false);
            }}
          >
            Siguiente ejercicio
          </Link>
        )}
      </div>
      <p className="muted">
        Se ejecuta con SQLite: algunas funciones difieren de MySQL, PostgreSQL u Oracle.
      </p>

      {check && (
        <p
          aria-live="polite"
          className={`font-semibold ${check.ok ? (peeked && !solved ? 'text-slate-700 dark:text-slate-300' : 'text-emerald-700 dark:text-emerald-400') : 'text-rose-700 dark:text-rose-400'}`}
        >
          {check.ok
            ? peeked && !solved
              ? 'El resultado coincide, pero como habías visto la solución no cuenta como resuelto.'
              : 'Correcto: el resultado coincide con el esperado.'
            : `Incorrecto. ${check.reason}`}
        </p>
      )}
      {run?.error && (
        <p className="card font-mono text-sm text-rose-700 dark:text-rose-400">
          Error: {run.error}
        </p>
      )}
      {run?.result && (
        <section className="card">
          <ResultTable result={run.result} />
        </section>
      )}
      {showSolution && (
        <section className="card">
          <h2 className="section-title mb-2">Solución propuesta</h2>
          <Markdown>{'```sql\n' + exercise.solution + '\n```'}</Markdown>
          <p className="muted">
            Hay otras formas válidas; se acepta cualquier consulta con el mismo resultado.
          </p>
        </section>
      )}
    </div>
  );
}
