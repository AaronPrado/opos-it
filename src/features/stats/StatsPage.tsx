import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useAnswers } from '../../hooks/useAnswers';
import { useActiveProfile } from '../../hooks/useSettings';
import { useCatalog } from '../../hooks/useCatalog';
import { profileModules } from '../../content/catalog';
import {
  accuracyIndex,
  activityByDay,
  averageMs,
  formatRate,
  studyStreak,
} from '../../domain/stats';
import { GENERATORS } from '../../generators';
import { ScoreChart } from './ScoreChart';

/** Stable default while the live query loads. */
const NONE: never[] = [];

const MODE_LABEL = {
  practice: 'Práctica',
  mock: 'Simulacro',
  review: 'Repaso',
  errors: 'Examen de errores',
} as const;

function Bar({ rate }: { rate: number | null }) {
  return (
    <div className="h-2 w-full rounded bg-slate-200 dark:bg-slate-800" aria-hidden>
      {rate !== null && (
        <div
          className="h-full rounded bg-brand-600 dark:bg-brand-400"
          style={{ width: `${rate * 100}%` }}
        />
      )}
    </div>
  );
}

export function StatsPage() {
  const catalog = useCatalog();
  const { exam, priorityOverrides } = useActiveProfile();
  const answers = useAnswers();
  const sessions = useLiveQuery(() => db.sessions.toArray(), [], NONE);
  const exercises = useLiveQuery(() => db.exercises.toArray(), [], NONE);
  const paper = useLiveQuery(() => db.paperAttempts.toArray(), [], NONE);
  const idx = useMemo(() => accuracyIndex(answers), [answers]);
  const modules = profileModules(catalog, exam, priorityOverrides);

  const timestamps = [
    ...answers.map((a) => a.at),
    ...exercises.map((e) => e.at),
    ...paper.map((p) => p.at),
  ];
  const streak = studyStreak(timestamps);
  const strip = activityByDay(timestamps, 28);
  const maxDay = Math.max(1, ...strip.map((d) => d.count));
  const decided = answers.filter((a) => a.chosen !== null);
  const rate = decided.length ? decided.filter((a) => a.correct).length / decided.length : null;
  const avg = averageMs(answers.map((a) => a.ms));
  const ids = new Set(modules.map((m) => m.module.id));
  const bank = catalog.questions.filter((q) => ids.has(q.moduleId));
  const count = (s: string) => bank.filter((q) => q.status === s).length;

  const mocks = sessions
    .filter((s) => s.mode === 'mock' && s.profileId === exam.id && s.summary?.scaled !== undefined)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((s) => ({
      date: new Date(s.startedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }),
      score: s.summary!.scaled!,
      total: s.questionIds.length,
    }));

  const recent = sessions
    .filter((x) => x.finishedAt && x.summary)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 10);

  const tiles = [
    ['Racha', `${streak} ${streak === 1 ? 'día' : 'días'}`],
    ['Preguntas respondidas', String(answers.length)],
    ['Tasa de acierto', formatRate(rate)],
    ['Tiempo medio por pregunta', avg === null ? '—' : `${Math.round(avg / 1000)} s`],
    ['Banco verificado', `${count('verified')} de ${bank.length}`],
    ['Pendientes de revisar', String(count('unverified'))],
  ];

  return (
    <div className="space-y-6">
      <h1 className="page-title">Estadísticas</h1>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="card">
            <p className="muted">{label}</p>
            <p className="stat-value mt-1">{value}</p>
          </div>
        ))}
      </section>

      <section className="card space-y-2">
        <h2 className="section-title">Actividad de los últimos 28 días</h2>
        <div className="flex gap-1" role="list">
          {strip.map((d) => (
            <div
              key={d.day}
              role="listitem"
              title={`${d.day}: ${d.count} actividades`}
              aria-label={`${d.day}: ${d.count} actividades`}
              className="h-6 flex-1 rounded-sm border border-slate-200 dark:border-slate-800"
              style={{
                background: d.count
                  ? `color-mix(in oklab, var(--color-brand-600) ${20 + (80 * d.count) / maxDay}%, transparent)`
                  : undefined,
              }}
            />
          ))}
        </div>
        <p className="muted">
          Cada casilla es un día; más oscura, más actividad (respuestas y ejercicios).
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="section-title">
          Nota de los simulacros (sobre {exam.scoring.testMaxPoints})
        </h2>
        {mocks.length === 0 ? (
          <p className="muted">Todavía no has hecho ningún simulacro.</p>
        ) : (
          <>
            <ScoreChart
              points={mocks}
              max={exam.scoring.testMaxPoints}
              min={exam.scoring.testMinPoints}
            />
            <details>
              <summary className="label cursor-pointer">Ver como tabla</summary>
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="font-medium">Fecha</th>
                    <th className="font-medium">Preguntas</th>
                    <th className="font-medium">Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {mocks.map((m, i) => (
                    <tr key={i} className="border-t border-slate-200 dark:border-slate-800">
                      <td className="py-1">{m.date}</td>
                      <td>{m.total}</td>
                      <td>{m.score.toLocaleString('es-ES')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </section>

      <section className="card space-y-2">
        <h2 className="section-title">Últimas sesiones</h2>
        {recent.length === 0 ? (
          <p className="muted">Todavía no has terminado ninguna sesión.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="font-medium">Fecha</th>
                  <th className="font-medium">Modo</th>
                  <th className="font-medium">Aciertos</th>
                  <th className="font-medium">Fallos</th>
                  <th className="font-medium">Blanco</th>
                  <th className="font-medium">Nota</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id} className="border-t border-slate-200 dark:border-slate-800">
                    <td className="py-1 pr-2">
                      {new Date(r.startedAt).toLocaleDateString('es-ES', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </td>
                    <td className="pr-2">{MODE_LABEL[r.mode]}</td>
                    <td>{r.summary!.correct}</td>
                    <td>{r.summary!.wrong}</td>
                    <td>{r.summary!.blank}</td>
                    <td>
                      {r.summary!.scaled !== undefined
                        ? `${r.summary!.scaled.toLocaleString('es-ES')} / ${r.summary!.maxPoints}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card space-y-2">
        <h2 className="section-title">Acierto por módulo y tema</h2>
        <p className="muted">
          Sin contar las respuestas en blanco. Despliega un módulo para ver sus temas.
        </p>
        {modules.map(({ module }) => {
          const acc = idx.byModule.get(module.id);
          return (
            <details
              key={module.id}
              className="border-t border-slate-200 pt-2 dark:border-slate-800"
            >
              <summary className="grid cursor-pointer grid-cols-[1fr_6rem_4rem] items-center gap-3 text-sm sm:grid-cols-[16rem_1fr_6rem_4rem]">
                <span className="font-medium">{module.name}</span>
                <span className="hidden sm:block">
                  <Bar rate={acc?.rate ?? null} />
                </span>
                <span className="muted">{acc?.answered ?? 0} resp.</span>
                <span className="text-right">{formatRate(acc?.rate ?? null)}</span>
              </summary>
              <ul className="mt-2 mb-1 space-y-1 pl-4">
                {module.topics.map((t) => {
                  const ta = idx.byTopic.get(`${module.id}/${t.id}`);
                  return (
                    <li
                      key={t.id}
                      className="grid grid-cols-[1fr_6rem_4rem] items-center gap-3 text-sm sm:grid-cols-[16rem_1fr_6rem_4rem]"
                    >
                      <span>{t.name}</span>
                      <span className="hidden sm:block">
                        <Bar rate={ta?.rate ?? null} />
                      </span>
                      <span className="muted">{ta?.answered ?? 0} resp.</span>
                      <span className="text-right">{formatRate(ta?.rate ?? null)}</span>
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </section>

      <section className="card space-y-2">
        <h2 className="section-title">Ejercicios y código</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="font-medium">Tipo</th>
              <th className="font-medium">Intentos</th>
              <th className="font-medium">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {GENERATORS.map((g) => {
              const mine = exercises.filter((e) => e.kind === g.id);
              const ok = mine.filter((e) => e.correct).length;
              return (
                <tr key={g.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-1">{g.name}</td>
                  <td>{mine.length}</td>
                  <td>
                    {mine.length ? `${Math.round((ok / mine.length) * 100)} % correctos` : '—'}
                  </td>
                </tr>
              );
            })}
            <tr className="border-t border-slate-200 dark:border-slate-800">
              <td className="py-1">SQL</td>
              <td>{exercises.filter((e) => e.kind === 'sql').length}</td>
              <td>
                {
                  new Set(
                    exercises.filter((e) => e.kind === 'sql' && e.correct).map((e) => e.variant),
                  ).size
                }{' '}
                ejercicios resueltos
              </td>
            </tr>
            <tr className="border-t border-slate-200 dark:border-slate-800">
              <td className="py-1">Modo papel (Java y C++)</td>
              <td>{paper.length}</td>
              <td>
                {paper.length
                  ? `Media ${((paper.reduce((s, p) => s + p.total / p.max, 0) / paper.length) * 10).toLocaleString('es-ES', { maximumFractionDigits: 1 })} / 10`
                  : '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}
