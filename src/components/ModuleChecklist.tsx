import { toggle } from '../domain/list';
import type { Module } from '../schemas/content';

/** Checkbox list of modules with an optional count per module. */
export function ModuleChecklist({
  modules,
  selected,
  onChange,
  counts,
  legend = 'Módulos',
  hint,
}: {
  modules: Module[];
  selected: string[];
  onChange: (ids: string[]) => void;
  counts?: Map<string, number>;
  legend?: string;
  hint?: string;
}) {
  return (
    <fieldset className="card space-y-1">
      <legend className="label px-1">{legend}</legend>
      {hint && <p className="muted">{hint}</p>}
      <div className="grid gap-1 sm:grid-cols-2">
        {modules.map((m) => (
          <label key={m.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(m.id)}
              onChange={() => onChange(toggle(selected, m.id))}
            />
            <span>
              {m.name}
              {counts && <span className="muted"> ({counts.get(m.id) ?? 0})</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="flex gap-2 pt-1">
        <button type="button" className="btn" onClick={() => onChange(modules.map((m) => m.id))}>
          Todos
        </button>
        <button type="button" className="btn" onClick={() => onChange([])}>
          Ninguno
        </button>
      </div>
    </fieldset>
  );
}
