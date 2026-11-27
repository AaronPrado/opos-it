import { useEffect, useState, useSyncExternalStore } from 'react';
import { updateStore } from '../pwa';

/**
 * App-wide notices: a new version is ready, or something could not be saved (for example,
 * storage is full or blocked). Errors are still logged to the console.
 */
export function AppNotices() {
  const needRefresh = useSyncExternalStore(updateStore.subscribe, updateStore.getSnapshot);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason instanceof Error ? e.reason.message : String(e.reason);
      setError(reason);
    };
    window.addEventListener('unhandledrejection', onRejection);
    return () => window.removeEventListener('unhandledrejection', onRejection);
  }, []);

  if (!needRefresh && !error) return null;
  return (
    <div className="mb-6 space-y-3" role="status" aria-live="polite">
      {needRefresh && (
        <div className="card flex flex-wrap items-center gap-3 border-brand-300 dark:border-brand-700">
          <p className="flex-1 text-sm">
            Hay una versión nueva de opos-it. Actualiza cuando no estés en mitad de un test.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void updateStore.apply()}
          >
            Actualizar
          </button>
          <button type="button" className="btn btn-ghost" onClick={updateStore.dismiss}>
            Más tarde
          </button>
        </div>
      )}
      {error && (
        <div className="card flex flex-wrap items-center gap-3 border-rose-300 dark:border-rose-800">
          <p className="flex-1 text-sm">
            <strong>No se ha podido completar una operación.</strong>{' '}
            <span className="text-slate-600 dark:text-slate-400">
              Puede que el almacenamiento del navegador esté lleno o bloqueado. Detalle: {error}
            </span>
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => setError(null)}>
            Cerrar
          </button>
        </div>
      )}
    </div>
  );
}
