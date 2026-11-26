import { catalog } from '../../content/appCatalog';
import { db } from '../../data/db';
import { resetProgress } from '../../data/progress';
import { saveSettings, useActiveProfile } from '../../hooks/useSettings';
import type { AppSettings } from '../../data/settings';

export function SettingsPage() {
  const { settings, exam, examDate } = useActiveProfile();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Ajustes</h1>

      <section className="card space-y-3">
        <h2 className="font-semibold">Perfil de examen</h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="label" htmlFor="profile">
            Perfil activo
          </label>
          <select
            id="profile"
            className="input"
            value={exam.id}
            onChange={(e) => {
              const activeProfileId = e.target.value;
              void saveSettings((s) => ({ ...s, activeProfileId }));
            }}
          >
            {catalog.exams.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="label" htmlFor="exam-date">
            Fecha del test
          </label>
          <input
            id="exam-date"
            type="date"
            className="input"
            value={examDate}
            onChange={(e) => {
              const value = e.target.value;
              if (!value) return;
              void saveSettings((s) => ({
                ...s,
                examDateOverrides: { ...s.examDateOverrides, [exam.id]: value },
              }));
            }}
          />
          {settings.examDateOverrides[exam.id] && (
            <button
              type="button"
              className="btn"
              onClick={() =>
                saveSettings((s) => {
                  const rest = { ...s.examDateOverrides };
                  delete rest[exam.id];
                  return { ...s, examDateOverrides: rest };
                })
              }
            >
              Volver a la fecha del perfil ({exam.examDate})
            </button>
          )}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Interfaz</h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="label" htmlFor="theme">
            Tema
          </label>
          <select
            id="theme"
            className="input"
            value={settings.theme}
            onChange={(e) => {
              // Read the value now: the controlled select resets before the async save runs.
              const theme = e.target.value as AppSettings['theme'];
              void saveSettings((s) => ({ ...s, theme }));
            }}
          >
            <option value="system">Según el sistema</option>
            <option value="light">Claro</option>
            <option value="dark">Oscuro</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.shuffleOptions}
            onChange={(e) => {
              const shuffleOptions = e.target.checked;
              void saveSettings((s) => ({ ...s, shuffleOptions }));
            }}
          />
          Barajar las opciones en la práctica
        </label>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Preguntas falladas</h2>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.blankCountsAsFail}
            onChange={(e) => {
              const blankCountsAsFail = e.target.checked;
              void saveSettings((s) => ({ ...s, blankCountsAsFail }));
            }}
          />
          Las respuestas en blanco cuentan como fallo
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="label" htmlFor="exit-streak">
            Aciertos seguidos en el examen de errores para salir de la lista
          </label>
          <input
            id="exit-streak"
            type="number"
            min={1}
            max={10}
            className="input w-20"
            value={settings.errorsExitStreak}
            onChange={(e) => {
              const errorsExitStreak = Math.min(10, Math.max(1, Number(e.target.value) || 1));
              void saveSettings((s) => ({ ...s, errorsExitStreak }));
            }}
          />
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Datos</h2>
        <p className="muted">
          El progreso se guarda solo en este navegador (IndexedDB). La copia de seguridad, la
          importación y la exportación están en la página Datos.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (
              window.confirm(
                'Se borrarán todas tus respuestas, sesiones, la lista de falladas y el repaso. ¿Continuar?',
              )
            )
              void resetProgress(db);
          }}
        >
          Borrar el progreso
        </button>
      </section>
    </div>
  );
}
