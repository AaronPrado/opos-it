import { Link } from 'react-router-dom';
import type { Penalty } from '../../schemas/content';
import type { QuizState } from '../../domain/quizSession';
import { blankStrategy, confidenceBreakdown, toScoredItems } from '../../domain/scoring';
import { QuizReview } from '../../components/QuizReview';

const fmt = (n: number) =>
  n.toLocaleString('es-ES', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const CONF = { sure: 'Seguro', doubt: 'Dudo', guess: 'A ciegas' } as const;

export function MockResult({
  state,
  penalty,
  maxPoints,
  minPoints,
  onAgain,
}: {
  state: QuizState;
  penalty: Penalty;
  maxPoints: number;
  minPoints: number;
  onAgain: () => void;
}) {
  const items = toScoredItems(state);
  const { actual, scenarios } = blankStrategy(items, penalty, maxPoints);
  const breakdown = confidenceBreakdown(items);
  const totalMs = state.answers.reduce((s, a) => s + (a?.ms ?? 0), 0);
  const answered = state.answers.filter((a) => a && a.ms > 0).length;
  const passes = actual.scaled >= minPoints;

  return (
    <div className="space-y-4">
      <h1 className="page-title">Resultado del simulacro</h1>
      <section className="card flex flex-col gap-6 sm:flex-row sm:items-center">
        <div>
          <p className="muted">Nota</p>
          <p className="num mt-1 text-6xl font-semibold tracking-tight">
            {fmt(actual.scaled)}
            <span className="text-2xl font-normal text-slate-500 dark:text-slate-400">
              {' '}
              / {maxPoints}
            </span>
          </p>
          <p className="muted num mt-1">{fmt(actual.score10)} sobre 10</p>
        </div>
        <div className="space-y-2 sm:ml-auto sm:max-w-xs">
          <span className={`badge ${passes ? 'badge-success' : 'badge-danger'}`}>
            {passes ? 'Llegas al mínimo' : 'No llegas al mínimo'} ({minPoints}/{maxPoints})
          </span>
          <p className="muted">
            El test es un ranking: solo pasan a la fase 2 los mejores por plaza, así que llegar al
            mínimo no basta.
          </p>
        </div>
      </section>

      <div className="card num grid gap-2 text-sm sm:grid-cols-3">
        <p>
          Aciertos: <strong>{actual.correct}</strong>
        </p>
        <p>
          Fallos: <strong>{actual.wrong}</strong>
        </p>
        <p>
          En blanco: <strong>{actual.blank}</strong>
        </p>
        <p>
          Puntuación neta: <strong>{fmt(actual.net)}</strong> de {actual.total}
        </p>
        <p>
          Tiempo total:{' '}
          <strong>
            {Math.floor(totalMs / 60000)} min {Math.round((totalMs % 60000) / 1000)} s
          </strong>
        </p>
        <p>
          Tiempo medio por pregunta:{' '}
          <strong>{answered ? Math.round(totalMs / answered / 1000) : 0} s</strong>
        </p>
      </div>

      <section className="card space-y-3">
        <h2 className="section-title">Estrategia en blanco</h2>
        <p className="muted">
          Nota que habrías sacado si hubieras dejado en blanco las preguntas según tu marcador de
          seguridad. Si dejarlas en blanco sube la nota, en el examen real te conviene no arriesgar
          con ese nivel de duda.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="py-1 font-medium">Escenario</th>
              <th className="py-1 font-medium">Preguntas afectadas</th>
              <th className="py-1 font-medium">Nota / {maxPoints}</th>
              <th className="py-1 font-medium">Diferencia</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-slate-200 dark:border-slate-800">
              <td className="py-1">Tus respuestas</td>
              <td>—</td>
              <td>{fmt(actual.scaled)}</td>
              <td>—</td>
            </tr>
            {scenarios.map((s) => (
              <tr key={s.label} className="border-t border-slate-200 dark:border-slate-800">
                <td className="py-1">{s.label}</td>
                <td>{s.affected}</td>
                <td>{fmt(s.score.scaled)}</td>
                <td
                  className={
                    s.delta > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : s.delta < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : ''
                  }
                >
                  {s.delta > 0 ? '+' : ''}
                  {fmt(s.delta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="py-1 font-medium">Seguridad</th>
              <th className="py-1 font-medium">Respondidas</th>
              <th className="py-1 font-medium">Aciertos</th>
              <th className="py-1 font-medium">Fallos</th>
              <th className="py-1 font-medium">Acierto</th>
            </tr>
          </thead>
          <tbody>
            {breakdown.map((b) => (
              <tr key={b.confidence} className="border-t border-slate-200 dark:border-slate-800">
                <td className="py-1">{CONF[b.confidence]}</td>
                <td>{b.answered}</td>
                <td>{b.correct}</td>
                <td>{b.wrong}</td>
                <td>{b.answered ? `${Math.round((b.correct / b.answered) * 100)} %` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={onAgain}>
          Nuevo simulacro
        </button>
        <Link to="/falladas" className="btn">
          Ver preguntas falladas
        </Link>
      </div>

      <h2 className="section-title">Revisión completa</h2>
      <QuizReview state={state} />
    </div>
  );
}
