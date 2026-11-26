import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { LANG_LABEL, RUBRIC, RUBRIC_LEVELS, paperExercises } from '../../content/codeCatalog';
import { Markdown } from '../../components/Markdown';
import { CodeEditor } from '../../components/CodeEditor';
import { db } from '../../data/db';

type Stage = 'ready' | 'writing' | 'review' | 'saved';

function Clock({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const left = Math.max(0, deadline - now);
  useEffect(() => {
    if (left === 0) onExpire();
  }, [left, onExpire]);
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return (
    <span
      className={`font-mono font-semibold ${left < 120_000 ? 'text-red-700 dark:text-red-400' : ''}`}
    >
      {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  );
}

export default function PaperExercisePage() {
  const { id = '' } = useParams();
  const exercise = paperExercises.find((e) => e.id === id);
  const [stage, setStage] = useState<Stage>('ready');
  const [minutes, setMinutes] = useState(exercise?.minutes ?? 20);
  const [code, setCode] = useState('');
  const [startedAt, setStartedAt] = useState(0);
  const [endedAt, setEndedAt] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const history = useLiveQuery(
    () => db.paperAttempts.where('exerciseId').equals(id).reverse().sortBy('at'),
    [id],
    [],
  );

  if (!exercise)
    return (
      <p>
        Ejercicio no encontrado. <Link to="/codigo">Volver</Link>
      </p>
    );

  const finish = () => {
    setEndedAt(Date.now());
    setStage('review');
  };
  const max = RUBRIC.length * 2;
  const total = RUBRIC.reduce((s, r) => s + (scores[r.id] ?? 0), 0);
  const complete = RUBRIC.every((r) => scores[r.id] !== undefined);
  const lang = exercise.lang === 'cpp' ? 'cpp' : 'java';

  return (
    <div className="space-y-4">
      <p>
        <Link to="/codigo" className="text-blue-700 underline dark:text-blue-400">
          Práctica de código
        </Link>
      </p>
      <h1 className="text-2xl font-semibold">
        {exercise.title} <span className="muted font-normal">· {LANG_LABEL[exercise.lang]}</span>
      </h1>
      <div className="card">
        <Markdown>{exercise.prompt}</Markdown>
      </div>

      {stage === 'ready' && (
        <div className="card flex flex-wrap items-center gap-3">
          <label className="label" htmlFor="p-minutes">
            Tiempo (minutos)
          </label>
          <input
            id="p-minutes"
            type="number"
            min={1}
            className="input w-20"
            value={minutes}
            onChange={(e) => setMinutes(Math.max(1, Number(e.target.value) || 1))}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setStartedAt(Date.now());
              setStage('writing');
            }}
          >
            Empezar
          </button>
          <p className="muted w-full">
            Escribe como en papel: sin autocompletado, sin ejecutar y sin consultar nada. Al
            terminar verás la solución modelo y te puntuarás con la rúbrica.
          </p>
        </div>
      )}

      {stage === 'writing' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="label">Tu solución</span>
            <Clock deadline={startedAt + minutes * 60_000} onExpire={finish} />
          </div>
          <CodeEditor label="Tu solución" value={code} onChange={setCode} rows={22} />
          <button type="button" className="btn btn-primary" onClick={finish}>
            Terminar y corregir
          </button>
        </div>
      )}

      {(stage === 'review' || stage === 'saved') && (
        <>
          <p className="muted">
            Tiempo empleado: {Math.round((endedAt - startedAt) / 60000)} min de {minutes}.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card space-y-2">
              <h2 className="font-semibold">Tu solución</h2>
              <Markdown>{'```' + lang + '\n' + (code.trim() || '// (vacío)') + '\n```'}</Markdown>
            </section>
            <section className="card space-y-2">
              <h2 className="font-semibold">Solución modelo</h2>
              <Markdown>{'```' + lang + '\n' + exercise.modelSolution + '\n```'}</Markdown>
            </section>
          </div>
          <section className="card">
            <h2 className="mb-1 font-semibold">Claves de la corrección</h2>
            <Markdown>{exercise.notes}</Markdown>
          </section>
          <form
            className="card space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!complete || stage === 'saved') return;
              void db.paperAttempts
                .add({
                  exerciseId: exercise.id,
                  lang: exercise.lang,
                  code,
                  scores,
                  total,
                  max,
                  ms: endedAt - startedAt,
                  at: new Date().toISOString(),
                })
                .then(() => setStage('saved'));
            }}
          >
            <h2 className="font-semibold">Rúbrica de autoevaluación</h2>
            {RUBRIC.map((r) => (
              <fieldset key={r.id} className="flex flex-wrap items-center gap-3">
                <legend className="sr-only">{r.label}</legend>
                <span className="min-w-64 flex-1 text-sm">{r.label}</span>
                {RUBRIC_LEVELS.map((l) => (
                  <label key={l.value} className="flex items-center gap-1 text-sm">
                    <input
                      type="radio"
                      name={r.id}
                      disabled={stage === 'saved'}
                      checked={scores[r.id] === l.value}
                      onChange={() => setScores((s) => ({ ...s, [r.id]: l.value }))}
                    />
                    {l.label}
                  </label>
                ))}
              </fieldset>
            ))}
            <p className="font-semibold">
              Puntuación: {total} / {max}
            </p>
            {stage === 'saved' ? (
              <p className="text-green-700 dark:text-green-400">Guardado.</p>
            ) : (
              <button type="submit" className="btn btn-primary" disabled={!complete}>
                Guardar puntuación
              </button>
            )}
            {stage === 'saved' && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setCode('');
                  setScores({});
                  setStage('ready');
                }}
              >
                Repetir el ejercicio
              </button>
            )}
          </form>
        </>
      )}

      {history.length > 0 && (
        <section className="card">
          <h2 className="mb-1 font-semibold">Intentos anteriores</h2>
          <ul className="text-sm">
            {history.map((h) => (
              <li key={h.id}>
                {new Date(h.at).toLocaleString('es-ES')}: {h.total}/{h.max} en{' '}
                {Math.round(h.ms / 60000)} min
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
