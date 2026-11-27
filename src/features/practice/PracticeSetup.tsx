import { useState } from 'react';
import { toggle } from '../../domain/list';
import { useCatalog } from '../../hooks/useCatalog';
import { profileModules } from '../../content/catalog';
import { filterQuestions, topicKey, type QuestionFilter } from '../../domain/selection';
import type { QuestionStatus } from '../../schemas/content';
import { useActiveProfile } from '../../hooks/useSettings';

export interface PracticeConfig {
  filter: QuestionFilter;
  count: number;
}

const STATUS_LABELS: Record<QuestionStatus, string> = {
  verified: 'Verificadas',
  unverified: 'Sin verificar',
  discarded: 'Descartadas',
};

export function PracticeSetup({
  initialModule,
  initialTopic,
  onStart,
}: {
  initialModule?: string;
  initialTopic?: string;
  onStart: (config: PracticeConfig) => void;
}) {
  const catalog = useCatalog();
  const { exam, priorityOverrides } = useActiveProfile();
  const modules = profileModules(catalog, exam, priorityOverrides).map((m) => m.module);
  const [moduleIds, setModuleIds] = useState<string[]>(initialModule ? [initialModule] : []);
  const [topicKeys, setTopicKeys] = useState<string[]>(
    initialModule && initialTopic ? [topicKey(initialModule, initialTopic)] : [],
  );
  const [difficulties, setDifficulties] = useState<(1 | 2 | 3)[]>([1, 2, 3]);
  const [statuses, setStatuses] = useState<QuestionStatus[]>(['verified', 'unverified']);
  const [count, setCount] = useState(20);

  const filter: QuestionFilter = {
    moduleIds: moduleIds.length ? moduleIds : modules.map((m) => m.id),
    topicKeys,
    difficulties,
    statuses,
  };
  // A few hundred questions: filtering on every render is cheap.
  // No difficulty or no status ticked means no questions (unlike modules, where none means all).
  const available =
    difficulties.length && statuses.length ? filterQuestions(catalog.questions, filter).length : 0;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        onStart({ filter, count });
      }}
    >
      <h1 className="page-title">Práctica por tema</h1>
      <p className="page-lead">
        Ves la corrección y la explicación después de cada respuesta. Sin módulos marcados se usan
        todos los del perfil; sin temas marcados, todos los temas de los módulos elegidos.
      </p>

      <fieldset className="card space-y-2">
        <legend className="label">Módulos y temas</legend>
        {modules.map((m) => {
          const checked = moduleIds.includes(m.id);
          return (
            <div key={m.id}>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    setModuleIds(toggle(moduleIds, m.id));
                    if (checked) setTopicKeys(topicKeys.filter((k) => !k.startsWith(`${m.id}/`)));
                  }}
                />
                <span>{m.name}</span>
              </label>
              {checked && (
                <div className="mt-1 mb-2 ml-6 grid gap-1 sm:grid-cols-2">
                  {m.topics.map((t) => {
                    const key = topicKey(m.id, t.id);
                    return (
                      <label key={t.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={topicKeys.includes(key)}
                          onChange={() => setTopicKeys(toggle(topicKeys, key))}
                        />
                        {t.name}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <fieldset className="card space-y-1">
          <legend className="label">Dificultad</legend>
          {([1, 2, 3] as const).map((d) => (
            <label key={d} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={difficulties.includes(d)}
                onChange={() => setDifficulties(toggle(difficulties, d))}
              />
              {['Básica', 'Media', 'Alta'][d - 1]}
            </label>
          ))}
        </fieldset>
        <fieldset className="card space-y-1">
          <legend className="label">Estado</legend>
          {(Object.keys(STATUS_LABELS) as QuestionStatus[]).map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={statuses.includes(s)}
                onChange={() => setStatuses(toggle(statuses, s))}
              />
              {STATUS_LABELS[s]}
            </label>
          ))}
        </fieldset>
        <div className="card space-y-1">
          <label className="label" htmlFor="count">
            Número de preguntas
          </label>
          <input
            id="count"
            type="number"
            min={1}
            max={500}
            className="input w-24"
            value={count}
            onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
          />
          <p className={available ? 'muted' : 'text-sm text-rose-700 dark:text-rose-400'}>
            {available
              ? `${available} disponibles con estos filtros`
              : 'Ninguna pregunta cumple estos filtros: marca al menos una dificultad y un estado.'}
          </p>
        </div>
      </div>

      <button type="submit" className="btn btn-primary" disabled={available === 0}>
        Empezar ({Math.min(count, available)} preguntas)
      </button>
    </form>
  );
}
