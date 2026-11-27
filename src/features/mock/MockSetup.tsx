import { useState } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { PRIORITY_LABELS, profileModules } from '../../content/catalog';
import { mockDistribution, mockPools } from '../../domain/mock';
import type { MockConfig } from '../../data/settings';
import type { QuestionStatus } from '../../schemas/content';
import { ModuleChecklist } from '../../components/ModuleChecklist';
import { toggle } from '../../domain/list';
import { useActiveProfile } from '../../hooks/useSettings';

const STATUS_LABELS: [QuestionStatus, string][] = [
  ['verified', 'Verificadas'],
  ['unverified', 'Sin verificar'],
];

export function MockSetup({ onStart }: { onStart: (config: MockConfig) => void }) {
  const catalog = useCatalog();
  const { exam, settings, priorityOverrides } = useActiveProfile();
  const pModules = profileModules(catalog, exam, priorityOverrides);
  const initial: MockConfig = settings.mockConfigs[exam.id] ?? {
    ...exam.mockDefaults,
    moduleIds: pModules.filter((m) => !m.optional).map((m) => m.module.id),
    statuses: ['verified', 'unverified'],
  };
  const [config, setConfig] = useState<MockConfig>(initial);
  const set = (patch: Partial<MockConfig>) => setConfig((c) => ({ ...c, ...patch }));

  const weights = pModules.map((m) => ({ moduleId: m.module.id, weight: m.weight }));
  const pools = mockPools(catalog.questions, config);
  const distribution = mockDistribution(catalog.questions, weights, config);
  const total = [...distribution.values()].reduce((a, b) => a + b, 0);
  const counts = new Map([...pools].map(([id, qs]) => [id, qs.length]));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onStart(config);
      }}
    >
      <h1 className="page-title">Simulacro</h1>
      <p className="page-lead">
        Sin corrección hasta el final. Las preguntas se reparten por módulo según las prioridades
        del perfil. Navantia no ha publicado el número de preguntas, el tiempo, las opciones ni si
        los fallos penalizan: ajusta estos valores cuando se conozcan.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label className="label" htmlFor="m-count">
              Número de preguntas
            </label>
            <input
              id="m-count"
              type="number"
              min={1}
              max={500}
              className="input w-24"
              value={config.questionCount}
              onChange={(e) => set({ questionCount: Math.max(1, Number(e.target.value) || 1) })}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="label" htmlFor="m-minutes">
              Tiempo (minutos)
            </label>
            <input
              id="m-minutes"
              type="number"
              min={1}
              max={600}
              className="input w-24"
              value={config.minutes}
              onChange={(e) => set({ minutes: Math.max(1, Number(e.target.value) || 1) })}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label className="label" htmlFor="m-options">
              Opciones por pregunta
            </label>
            <select
              id="m-options"
              className="input w-24"
              value={config.optionsPerQuestion}
              onChange={(e) => set({ optionsPerQuestion: Number(e.target.value) === 3 ? 3 : 4 })}
            >
              <option value={4}>4</option>
              <option value={3}>3</option>
            </select>
          </div>
          {config.optionsPerQuestion === 3 && (
            <p className="muted">
              Con 3 opciones se quita al azar una incorrecta de cada pregunta.
            </p>
          )}
        </div>

        <fieldset className="card space-y-2">
          <legend className="label">Penalización por fallo</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              checked={config.penalty.type === 'none'}
              onChange={() => set({ penalty: { type: 'none' } })}
            />
            Sin penalización
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              checked={config.penalty.type === 'standard'}
              onChange={() => set({ penalty: { type: 'standard' } })}
            />
            Estándar: aciertos − errores / (n − 1)
          </label>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            <input
              type="radio"
              checked={config.penalty.type === 'custom'}
              onChange={() => set({ penalty: { type: 'custom', value: 0.25 } })}
            />
            Personalizada: cada fallo resta
            <input
              type="number"
              step={0.05}
              min={0}
              max={1}
              className="input w-20"
              aria-label="Puntos que resta cada fallo"
              disabled={config.penalty.type !== 'custom'}
              value={config.penalty.type === 'custom' ? config.penalty.value : 0.25}
              onChange={(e) => {
                const value = Math.min(1, Math.max(0, Number(e.target.value) || 0));
                set({ penalty: { type: 'custom', value } });
              }}
            />
            aciertos
          </label>
        </fieldset>
      </div>

      <ModuleChecklist
        modules={pModules.map((m) => m.module)}
        selected={config.moduleIds}
        onChange={(moduleIds) => set({ moduleIds })}
        counts={counts}
        legend="Módulos incluidos (preguntas disponibles)"
      />

      <fieldset className="card flex flex-wrap gap-4">
        <legend className="label">Estado de las preguntas</legend>
        {STATUS_LABELS.map(([s, label]) => (
          <label key={s} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={config.statuses.includes(s)}
              onChange={() => set({ statuses: toggle(config.statuses, s) })}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <details className="card">
        <summary className="cursor-pointer label">Reparto previsto: {total} preguntas</summary>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="py-1 font-medium">Módulo</th>
              <th className="py-1 font-medium">Prioridad</th>
              <th className="py-1 font-medium">Preguntas</th>
            </tr>
          </thead>
          <tbody>
            {pModules
              .filter((m) => config.moduleIds.includes(m.module.id))
              .map((m) => (
                <tr key={m.module.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-1">{m.module.name}</td>
                  <td>{PRIORITY_LABELS[m.priority]}</td>
                  <td>{distribution.get(m.module.id) ?? 0}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>

      {total < config.questionCount && total > 0 && (
        <p className="muted">
          Solo hay {total} preguntas disponibles con estos filtros; el simulacro tendrá {total}.
        </p>
      )}
      {total === 0 && (
        <p className="text-sm text-rose-700 dark:text-rose-400">
          No hay preguntas con esta configuración: marca al menos un módulo y un estado.
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={total === 0}>
        Empezar simulacro ({total} preguntas, {config.minutes} min)
      </button>
    </form>
  );
}
