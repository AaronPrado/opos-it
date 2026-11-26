import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAnswers } from '../../hooks/useAnswers';
import { saveSettings, useActiveProfile } from '../../hooks/useSettings';
import { useCatalog } from '../../hooks/useCatalog';
import { useDueCards, useFailed } from '../../hooks/useProgress';
import { PRIORITY_LABELS, profileModules } from '../../content/catalog';
import { accuracyIndex, formatRate } from '../../domain/stats';
import { buildWeeklyPlan, moduleShares, MIN_ANSWERS, type PlanTask } from '../../domain/plan';
import { daysUntil, formatDate } from '../../domain/dates';

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function TaskLine({ task }: { task: PlanTask }) {
  switch (task.kind) {
    case 'mock':
      return (
        <>
          <Link to="/simulacro" className="text-blue-700 underline dark:text-blue-400">
            Simulacro
          </Link>{' '}
          completo
        </>
      );
    case 'review':
      return (
        <>
          <Link to="/repaso" className="text-blue-700 underline dark:text-blue-400">
            Repaso espaciado
          </Link>{' '}
          ({task.count} pendientes hoy)
        </>
      );
    case 'errors':
      return (
        <>
          <Link to="/examen-errores" className="text-blue-700 underline dark:text-blue-400">
            Examen de errores
          </Link>{' '}
          ({task.count} preguntas)
        </>
      );
    case 'practice':
      return (
        <>
          <Link
            to={`/practica?modulo=${task.moduleId}`}
            className="text-blue-700 underline dark:text-blue-400"
          >
            Práctica de {task.name}
          </Link>{' '}
          (unas {task.questions} preguntas)
        </>
      );
  }
}

export function PlanPage() {
  const catalog = useCatalog();
  const { exam, examDate, settings, priorityOverrides } = useActiveProfile();
  const answers = useAnswers();
  const failed = useFailed();
  const due = useDueCards();
  const idx = useMemo(() => accuracyIndex(answers), [answers]);
  const days = daysUntil(examDate);
  const modules = profileModules(catalog, exam, priorityOverrides).map((m) => {
    const acc = idx.byModule.get(m.module.id);
    return {
      moduleId: m.module.id,
      name: m.module.name,
      weight: m.weight,
      accuracy: acc?.rate ?? null,
      answered: (acc?.correct ?? 0) + (acc?.wrong ?? 0),
      priority: m.priority,
    };
  });
  const shares = moduleShares(modules);
  const plan = buildWeeklyPlan({
    modules,
    failedCount: failed.length,
    dueCount: due.length,
    daysLeft: days,
    minutesPerDay: settings.minutesPerDay,
    start: new Date(),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Plan semanal</h1>
      <div className="card flex flex-wrap items-end gap-6">
        <p>
          <span className="text-3xl font-semibold">{Math.max(0, days)}</span> días
          <span className="muted">
            {' '}
            ({Math.max(0, Math.floor(days / 7))} semanas) hasta el {formatDate(examDate)}
          </span>
        </p>
        <div className="flex items-center gap-2">
          <label className="label" htmlFor="minutes-day">
            Minutos al día
          </label>
          <input
            id="minutes-day"
            type="number"
            min={15}
            max={600}
            step={15}
            className="input w-24"
            value={settings.minutesPerDay}
            onChange={(e) => {
              const minutesPerDay = Math.min(600, Math.max(15, Number(e.target.value) || 15));
              void saveSettings((s) => ({ ...s, minutesPerDay }));
            }}
          />
        </div>
      </div>
      <p className="muted">
        El plan reparte el tiempo según la prioridad de cada módulo y tu tasa de fallo: a más
        fallos, más tiempo. Con menos de {MIN_ANSWERS} respuestas en un módulo se supone un 50 % de
        acierto. Cada día incluye el repaso pendiente y, en días alternos, el examen de errores; el
        sábado, un simulacro. Se recalcula cada vez que abres esta página.
      </p>

      <ol className="space-y-2">
        {plan.map((day) => (
          <li key={day.date.toISOString()} className="card">
            <h2 className="font-semibold">
              {upperFirst(
                day.date.toLocaleDateString('es-ES', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }),
              )}
            </h2>
            <ul className="mt-1 space-y-1 text-sm">
              {day.tasks.map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span className="muted w-14 shrink-0 text-right">{t.minutes} min</span>
                  <span>
                    <TaskLine task={t} />
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <section className="card">
        <h2 className="mb-2 font-semibold">Reparto del tiempo de práctica</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="font-medium">Módulo</th>
              <th className="font-medium">Prioridad</th>
              <th className="font-medium">Acierto</th>
              <th className="font-medium">Peso en el plan</th>
            </tr>
          </thead>
          <tbody>
            {modules
              .slice()
              .sort((a, b) => (shares.get(b.moduleId) ?? 0) - (shares.get(a.moduleId) ?? 0))
              .map((m) => (
                <tr key={m.moduleId} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-1">{m.name}</td>
                  <td>{PRIORITY_LABELS[m.priority]}</td>
                  <td>
                    {formatRate(m.accuracy)}
                    {m.answered < MIN_ANSWERS && <span className="muted"> (pocos datos)</span>}
                  </td>
                  <td>{Math.round((shares.get(m.moduleId) ?? 0) * 100)} %</td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
