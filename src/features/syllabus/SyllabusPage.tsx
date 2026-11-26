import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { PRIORITY_LABELS, profileModules } from '../../content/catalog';
import { PRIORITIES, type Priority } from '../../schemas/content';
import { saveSettings, useActiveProfile } from '../../hooks/useSettings';
import { useAnswers } from '../../hooks/useAnswers';
import { accuracyIndex, formatRate } from '../../domain/stats';

export function SyllabusPage() {
  const catalog = useCatalog();
  const { exam, priorityOverrides } = useActiveProfile();
  const answers = useAnswers();
  const stats = useMemo(() => accuracyIndex(answers), [answers]);
  const modules = profileModules(catalog, exam, priorityOverrides);

  const countBy = (moduleId: string, topicId?: string) =>
    catalog.questions.filter(
      (q) =>
        q.moduleId === moduleId && (!topicId || q.topicId === topicId) && q.status !== 'discarded',
    ).length;

  const setPriority = (moduleId: string, priority: Priority) =>
    saveSettings((s) => ({
      ...s,
      priorityOverrides: {
        ...s.priorityOverrides,
        [exam.id]: { ...s.priorityOverrides[exam.id], [moduleId]: priority },
      },
    }));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Temario</h1>
      <p className="muted">
        Prioridades del perfil {exam.name}. Puedes cambiarlas; se guardan solo en este navegador y
        servirán para repartir las preguntas del simulacro y el plan semanal.
      </p>
      {modules.map(({ module, priority, optional }) => {
        const acc = stats.byModule.get(module.id);
        return (
          <details key={module.id} className="card" open={false}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-semibold">
                {module.name}
                {optional && <span className="muted font-normal"> (opcional)</span>}
              </span>
              <span className="muted">{countBy(module.id)} preguntas</span>
              <span className="muted">Acierto {formatRate(acc?.rate ?? null)}</span>
            </summary>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="label" htmlFor={`prio-${module.id}`}>
                Prioridad
              </label>
              <select
                id={`prio-${module.id}`}
                className="input"
                value={priority}
                onChange={(e) => setPriority(module.id, e.target.value as Priority)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
              <Link to={`/practica?modulo=${module.id}`} className="btn">
                Practicar módulo
              </Link>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="py-1 font-medium">Tema</th>
                    <th className="py-1 pr-2 font-medium">Preguntas</th>
                    <th className="hidden py-1 font-medium sm:table-cell">Respondidas</th>
                    <th className="py-1 font-medium">Acierto</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {module.topics.map((t) => {
                    const tAcc = stats.byTopic.get(`${module.id}/${t.id}`);
                    const n = countBy(module.id, t.id);
                    return (
                      <tr key={t.id} className="border-t border-slate-200 dark:border-slate-800">
                        <td className="py-1.5 pr-2">{t.name}</td>
                        <td>{n}</td>
                        <td className="hidden sm:table-cell">{tAcc?.answered ?? 0}</td>
                        <td>{formatRate(tAcc?.rate ?? null)}</td>
                        <td className="text-right">
                          {n > 0 && (
                            <Link
                              to={`/practica?modulo=${module.id}&tema=${t.id}`}
                              className="text-blue-700 underline dark:text-blue-400"
                            >
                              Practicar
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        );
      })}
    </div>
  );
}
