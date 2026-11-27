import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { generatorsById } from '../../generators';
import { checkField, type Exercise, type FieldKind } from '../../generators/types';
import { Markdown, InlineMarkdown } from '../../components/Markdown';
import { OPTION_LETTERS } from '../../domain/presentation';
import { db } from '../../data/db';
import { recordExercise } from '../../data/progress';

// Mobile keyboards: digits and a dot for IPs, digits only for binary and octal.
// Integers stay as text because numeric keyboards on iOS have no minus sign.
const INPUT_MODE: Partial<Record<FieldKind, 'decimal' | 'numeric'>> = {
  ip: 'decimal',
  bin: 'numeric',
  bits: 'numeric',
  oct: 'numeric',
};

const newSeed = () => Math.floor(Math.random() * 1_000_000_000);

export function ExercisePage() {
  const { id = '' } = useParams();
  const generator = generatorsById.get(id);
  const [variant, setVariant] = useState(generator?.variants[0]?.id ?? '');
  const [seed, setSeed] = useState(newSeed);
  const [streak, setStreak] = useState({ done: 0, ok: 0 });

  if (!generator)
    return (
      <p>
        Generador no encontrado. <Link to="/ejercicios">Volver</Link>
      </p>
    );

  const exercise = generator.generate(seed, variant);
  return (
    <div className="space-y-4">
      <p>
        <Link to="/ejercicios" className="link">
          Ejercicios
        </Link>
      </p>
      <h1 className="page-title">{generator.name}</h1>
      <div className="flex flex-wrap items-center gap-3">
        <label className="label" htmlFor="variant">
          Tipo
        </label>
        <select
          id="variant"
          className="input"
          value={variant}
          onChange={(e) => {
            setVariant(e.target.value);
            setSeed(newSeed());
          }}
        >
          {generator.variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <span className="muted">
          Código del ejercicio {seed} · En esta sesión: {streak.ok} de {streak.done} correctos
        </span>
      </div>
      <ExerciseCard
        key={`${variant}-${seed}`}
        exercise={exercise}
        onChecked={(correct) => {
          setStreak((s) => ({ done: s.done + 1, ok: s.ok + (correct ? 1 : 0) }));
          void recordExercise(db, { kind: generator.id, variant, seed, correct });
        }}
        onNext={() => setSeed(newSeed())}
      />
    </div>
  );
}

function ExerciseCard({
  exercise,
  onChecked,
  onNext,
}: {
  exercise: Exercise;
  onChecked: (correct: boolean) => void;
  onNext: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  /** The solution was opened before answering: the exercise counts as not solved. */
  const [peeked, setPeeked] = useState(false);

  const fieldResults = exercise.fields?.map((f) => checkField(f, values[f.key] ?? ''));
  const allCorrect = exercise.choices
    ? choice === exercise.choices.correct
    : (fieldResults ?? []).every(Boolean);

  const complete = exercise.choices
    ? choice !== null
    : (exercise.fields ?? []).every((f) => (values[f.key] ?? '').trim() !== '');

  function check() {
    if (checked || !complete) return;
    setChecked(true);
    setShowSolution(true);
    onChecked(allCorrect);
  }

  function revealSolution() {
    if (!checked) {
      setPeeked(true);
      setChecked(true);
      onChecked(false);
    }
    setShowSolution(true);
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (checked) onNext();
        else check();
      }}
    >
      <div className="card">
        <Markdown>{exercise.prompt}</Markdown>
      </div>

      {exercise.fields && (
        <div className="card grid gap-3 sm:grid-cols-2">
          {exercise.fields.map((f, i) => (
            <div key={f.key} className="flex flex-col gap-1">
              <label className="label" htmlFor={`f-${f.key}`}>
                {f.label}
              </label>
              <input
                id={`f-${f.key}`}
                className={`input font-mono ${
                  checked ? (fieldResults![i] ? 'border-emerald-500' : 'border-rose-500') : ''
                }`}
                autoComplete="off"
                spellCheck={false}
                autoFocus={i === 0}
                placeholder={f.placeholder}
                inputMode={INPUT_MODE[f.kind]}
                readOnly={checked}
                value={values[f.key] ?? ''}
                onChange={(e) => {
                  const value = e.target.value;
                  setValues((v) => ({ ...v, [f.key]: value }));
                }}
              />
              {checked && !fieldResults![i] && (
                <span className="text-sm text-rose-700 dark:text-rose-400">
                  Correcto: <span className="font-mono">{f.expected}</span>
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {exercise.choices && (
        <ol className="space-y-2" aria-label="Opciones">
          {exercise.choices.options.map((o, i) => {
            const isRight = i === exercise.choices!.correct;
            let style =
              'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800';
            if (checked && isRight)
              style = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60';
            else if (checked && choice === i)
              style = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60';
            else if (choice === i) style = 'border-brand-600 bg-brand-50 dark:bg-brand-950';
            return (
              <li key={o}>
                <button
                  type="button"
                  disabled={checked}
                  aria-pressed={choice === i}
                  onClick={() => setChoice(i)}
                  className={`flex w-full items-start gap-3 rounded-md border bg-white px-3 py-2.5 text-left dark:bg-slate-900 ${style}`}
                >
                  <span className="font-mono text-sm font-semibold">{OPTION_LETTERS[i]}</span>
                  <span className="flex-1">
                    <InlineMarkdown>{o}</InlineMarkdown>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {checked && (
        <p
          className={`font-semibold ${peeked ? 'text-slate-700 dark:text-slate-300' : allCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}
          aria-live="polite"
        >
          {peeked
            ? 'Has visto la solución antes de responder: el ejercicio no cuenta como acierto.'
            : allCorrect
              ? 'Correcto.'
              : 'Hay errores: revisa los campos marcados y la solución.'}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {!checked ? (
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!complete}
            title={complete ? undefined : 'Responde todos los campos para comprobar'}
          >
            Comprobar <span className="kbd">Intro</span>
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" autoFocus>
            Otro ejercicio <span className="kbd">Intro</span>
          </button>
        )}
        {showSolution ? (
          <button type="button" className="btn" onClick={() => setShowSolution(false)}>
            Ocultar solución
          </button>
        ) : (
          <button type="button" className="btn" onClick={revealSolution}>
            {checked ? 'Ver solución' : 'Rendirse y ver la solución'}
          </button>
        )}
        {!checked && (
          <button type="button" className="btn" onClick={onNext}>
            Saltar
          </button>
        )}
      </div>

      {showSolution && (
        <section className="card">
          <h2 className="section-title mb-2">Solución</h2>
          <Markdown>{exercise.solution}</Markdown>
        </section>
      )}
    </form>
  );
}
