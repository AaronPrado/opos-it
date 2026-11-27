import { useState } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { sortFailed, type FailedSort } from '../../domain/failedList';
import { OPTION_LETTERS } from '../../domain/presentation';
import { InlineMarkdown, Markdown } from '../../components/Markdown';
import { ErrorsExamButton } from '../../components/ErrorsExamButton';
import { useFailed } from '../../hooks/useProgress';
import { db } from '../../data/db';
import { removeFailed } from '../../data/progress';
import { useSettings } from '../../hooks/useSettings';

export function FailedPage() {
  const catalog = useCatalog();
  const entries = useFailed();
  const settings = useSettings();
  const [moduleId, setModuleId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [sort, setSort] = useState<FailedSort>('count');

  const modulesWithFailures = catalog.modules.filter((m) =>
    entries.some((e) => e.moduleId === m.id),
  );
  const module = catalog.modulesById.get(moduleId);
  const filtered = sortFailed(
    entries.filter(
      (e) => (!moduleId || e.moduleId === moduleId) && (!topicId || e.topicId === topicId),
    ),
    sort,
  );

  return (
    <div className="space-y-4">
      <h1 className="page-title">Preguntas falladas</h1>
      <p className="page-lead">
        Cada pregunta que fallas en cualquier modo entra aquí; si ya estaba, aumenta su contador.
        Sale de la lista cuando la aciertas {settings.errorsExitStreak}{' '}
        {settings.errorsExitStreak === 1 ? 'vez' : 'veces seguidas'} en el examen de errores.
        {settings.blankCountsAsFail
          ? ' Las respuestas en blanco cuentan como fallo.'
          : ' Las respuestas en blanco no cuentan como fallo (se puede cambiar en Ajustes).'}
      </p>
      <ErrorsExamButton primary />

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="f-module">
            Módulo
          </label>
          <select
            id="f-module"
            className="input"
            value={moduleId}
            onChange={(e) => {
              setModuleId(e.target.value);
              setTopicId('');
            }}
          >
            <option value="">Todos</option>
            {modulesWithFailures.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="f-topic">
            Tema
          </label>
          <select
            id="f-topic"
            className="input"
            value={topicId}
            disabled={!module}
            onChange={(e) => setTopicId(e.target.value)}
          >
            <option value="">Todos</option>
            {module?.topics
              .filter((t) => entries.some((e) => e.moduleId === module.id && e.topicId === t.id))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="f-sort">
            Ordenar por
          </label>
          <select
            id="f-sort"
            className="input"
            value={sort}
            onChange={(e) => setSort(e.target.value as FailedSort)}
          >
            <option value="count">Número de fallos</option>
            <option value="date">Fecha del último fallo</option>
          </select>
        </div>
        <p className="muted pb-1.5">{filtered.length} preguntas</p>
      </div>

      {filtered.length === 0 && (
        <p className="card muted">No hay preguntas falladas con estos filtros.</p>
      )}

      <ol className="space-y-2">
        {filtered.map((e) => {
          const q = catalog.questionsById.get(e.questionId)!;
          const m = catalog.modulesById.get(q.moduleId);
          const t = m?.topics.find((x) => x.id === q.topicId);
          return (
            <li key={e.questionId} className="card">
              <details>
                <summary className="cursor-pointer">
                  <span className="font-medium">
                    {e.failCount} {e.failCount === 1 ? 'fallo' : 'fallos'}
                  </span>
                  <span className="muted">
                    {' '}
                    · último {new Date(e.lastFailedAt).toLocaleDateString('es-ES')} · aciertos
                    seguidos {e.correctStreak}/{settings.errorsExitStreak} · {m?.name} · {t?.name}
                  </span>
                  <div className="mt-1">
                    <InlineMarkdown>{q.stem.split('\n')[0]!}</InlineMarkdown>
                  </div>
                </summary>
                <div className="mt-3 border-t border-slate-200 pt-2 dark:border-slate-800">
                  <Markdown>{q.stem}</Markdown>
                  <ul className="my-2 space-y-1">
                    {q.options.map((o, i) => (
                      <li
                        key={i}
                        className={
                          i === q.correct
                            ? 'font-medium text-emerald-700 dark:text-emerald-400'
                            : ''
                        }
                      >
                        {OPTION_LETTERS[i]}. <InlineMarkdown>{o}</InlineMarkdown>
                      </li>
                    ))}
                  </ul>
                  <Markdown>{q.explanation}</Markdown>
                  <button
                    type="button"
                    className="btn mt-2"
                    onClick={() => void removeFailed(db, e.questionId)}
                  >
                    Quitar de la lista
                  </button>
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
