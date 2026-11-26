import { useEffect, useRef, useState } from 'react';
import { seriesGenerator } from '../../generators/series';
import type { Exercise } from '../../generators/types';
import { InlineMarkdown, Markdown } from '../../components/Markdown';
import { OPTION_LETTERS } from '../../domain/presentation';
import { db } from '../../data/db';
import { recordExercise } from '../../data/progress';

interface Item {
  exercise: Exercise;
  /** Index chosen, or null when skipped. */
  chosen: number | null;
  ms: number;
}

type Stage = { name: 'setup' } | { name: 'running'; deadline: number } | { name: 'done' };

const newSeed = () => Math.floor(Math.random() * 1_000_000_000);

export function PsychoPage() {
  const [variant, setVariant] = useState('mixed');
  const [minutes, setMinutes] = useState(5);
  const [stage, setStage] = useState<Stage>({ name: 'setup' });
  const [items, setItems] = useState<Item[]>([]);
  const [current, setCurrent] = useState<Exercise | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const shownAt = useRef(0);

  function start() {
    setItems([]);
    setCurrent(seriesGenerator.generate(newSeed(), variant));
    shownAt.current = Date.now();
    setNow(Date.now());
    setStage({ name: 'running', deadline: Date.now() + minutes * 60_000 });
  }

  function answer(chosen: number | null) {
    if (!current || stage.name !== 'running') return;
    const ms = Date.now() - shownAt.current;
    setItems((list) => [...list, { exercise: current, chosen, ms }]);
    if (chosen !== null)
      void recordExercise(db, {
        kind: 'series',
        variant: `timed-${variant}`,
        seed: current.seed,
        correct: chosen === current.choices!.correct,
      });
    setCurrent(seriesGenerator.generate(newSeed(), variant));
    shownAt.current = Date.now();
  }

  // Timer.
  useEffect(() => {
    if (stage.name !== 'running') return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= stage.deadline) setStage({ name: 'done' });
    }, 250);
    return () => window.clearInterval(id);
  }, [stage]);

  // Keyboard: 1-4 answer, B skip.
  useEffect(() => {
    if (stage.name !== 'running') return;
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (/^[1-4]$/.test(k)) answer(Number(k) - 1);
      else if (k === 'b') answer(null);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (stage.name === 'setup')
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Psicotécnico</h1>
        <p className="muted">
          Series numéricas y de letras contra el reloj, para entrenar el ritmo de la prueba
          psicotécnica (10 puntos en la fase 2). Responde tantas como puedas: cada respuesta pasa
          directamente a la siguiente serie. Las letras usan el alfabeto español de 27 letras, con
          Ñ.
        </p>
        <div className="card flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="ps-variant">
              Tipo
            </label>
            <select
              id="ps-variant"
              className="input"
              value={variant}
              onChange={(e) => setVariant(e.target.value)}
            >
              {seriesGenerator.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="ps-minutes">
              Minutos
            </label>
            <input
              id="ps-minutes"
              type="number"
              min={1}
              max={60}
              className="input w-20"
              value={minutes}
              onChange={(e) => setMinutes(Math.min(60, Math.max(1, Number(e.target.value) || 1)))}
            />
          </div>
          <button type="button" className="btn btn-primary" onClick={start}>
            Empezar
          </button>
        </div>
      </div>
    );

  if (stage.name === 'running' && current) {
    const left = Math.max(0, stage.deadline - now);
    const mm = String(Math.floor(left / 60000)).padStart(2, '0');
    const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Psicotécnico · {items.length} respondidas</span>
          <span
            className={`font-mono font-semibold ${left < 30_000 ? 'text-red-700 dark:text-red-400' : ''}`}
          >
            {mm}:{ss}
          </span>
        </div>
        <div className="card text-lg">
          <Markdown>{current.prompt}</Markdown>
        </div>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Opciones">
          {current.choices!.options.map((o, i) => (
            <li key={o}>
              <button
                type="button"
                className="btn w-full justify-start py-3 font-mono text-lg"
                onClick={() => answer(i)}
              >
                <span className="text-sm">{OPTION_LETTERS[i]}</span>{' '}
                <InlineMarkdown>{o}</InlineMarkdown>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => answer(null)}>
            Saltar <span className="kbd">B</span>
          </button>
          <button type="button" className="btn ml-auto" onClick={() => setStage({ name: 'done' })}>
            Terminar ahora
          </button>
        </div>
        <p className="muted keyboard-help">
          Teclado: <span className="kbd">1</span>–<span className="kbd">4</span> responder,{' '}
          <span className="kbd">B</span> saltar.
        </p>
      </div>
    );
  }

  const answered = items.filter((i) => i.chosen !== null);
  const correct = answered.filter((i) => i.chosen === i.exercise.choices!.correct).length;
  const wrong = answered.length - correct;
  const skipped = items.length - answered.length;
  const net = correct - wrong / 3;
  const elapsed = items.reduce((s, i) => s + i.ms, 0);
  const mistakes = items.filter((i) => i.chosen !== i.exercise.choices!.correct);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Resultado del psicotécnico</h1>
      <div className="card grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <p>
          <span className="block text-2xl font-semibold">{correct}</span> aciertos
        </p>
        <p>
          <span className="block text-2xl font-semibold">{wrong}</span> fallos
        </p>
        <p>
          <span className="block text-2xl font-semibold">{skipped}</span> saltadas
        </p>
        <p>
          <span className="block text-2xl font-semibold">
            {items.length ? Math.round(elapsed / items.length / 100) / 10 : 0} s
          </span>{' '}
          por serie
        </p>
      </div>
      <p className="muted">
        Acierto: {answered.length ? Math.round((correct / answered.length) * 100) : 0} %. Con una
        penalización de un tercio por fallo (habitual con 4 opciones), la puntuación neta sería{' '}
        {net.toLocaleString('es-ES', { maximumFractionDigits: 2 })}.
      </p>
      <button type="button" className="btn btn-primary" onClick={() => setStage({ name: 'setup' })}>
        Otra ronda
      </button>
      {mistakes.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Fallos y saltadas</h2>
          {mistakes.map((m, i) => (
            <div key={i} className="card space-y-1">
              <Markdown>{m.exercise.prompt}</Markdown>
              <p className="text-sm">
                Tu respuesta:{' '}
                {m.chosen === null ? (
                  'saltada'
                ) : (
                  <InlineMarkdown>{m.exercise.choices!.options[m.chosen]!}</InlineMarkdown>
                )}{' '}
                · Correcta:{' '}
                <InlineMarkdown>
                  {m.exercise.choices!.options[m.exercise.choices!.correct]!}
                </InlineMarkdown>
              </p>
              <Markdown className="muted">{m.exercise.solution}</Markdown>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
