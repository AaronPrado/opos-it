import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../../hooks/useCatalog';
import { useRemoteUser } from '../../hooks/useRemote';
import { listNotes, type RemoteNotes } from '../../data/remote';
import { groupNotes } from '../../domain/notes';

/** Result of listing the notes for one signed-in user (a new user means a new request). */
type Load = { email: string } & (
  ({ state: 'ready' } & RemoteNotes) | { state: 'error'; message: string }
);

export function NotesPage() {
  const catalog = useCatalog();
  const remote = useRemoteUser();
  const [result, setResult] = useState<Load | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const email = remote.email;
    if (!email) return;
    let alive = true;
    listNotes().then(
      (list) => alive && setResult({ email, state: 'ready', ...list }),
      (e: unknown) =>
        alive &&
        setResult({ email, state: 'error', message: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      alive = false;
    };
  }, [remote.email]);

  // A result for another account (after signing out and in again) counts as still loading.
  const load = result && result.email === remote.email ? result : null;
  const notes = load?.state === 'ready' ? load.notes : null;
  const titles = load?.state === 'ready' ? load.titles : null;
  const urls = useMemo(() => new Map((notes ?? []).map((n) => [n.path, n.url])), [notes]);
  const groups = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('es');
    return groupNotes(notes ?? [], catalog.modules, titles ?? undefined)
      .map((g) => ({
        ...g,
        entries: q
          ? g.entries.filter((e) => `${e.title} ${g.label}`.toLocaleLowerCase('es').includes(q))
          : g.entries,
      }))
      .filter((g) => g.entries.length > 0);
  }, [notes, titles, catalog.modules, query]);

  return (
    <div className="space-y-4">
      <h1 className="page-title">Apuntes</h1>
      <p className="page-lead">
        Los apuntes en PDF, ordenados como el temario. Son privados: solo los pueden abrir las
        personas invitadas, después de iniciar sesión.
      </p>

      {!remote.configured ? (
        <p className="card muted">
          Los apuntes se guardan en Supabase y la sincronización no está configurada. El README
          explica cómo activarla.
        </p>
      ) : remote.loading ? (
        <p className="muted">Comprobando la sesión…</p>
      ) : !remote.email ? (
        <p className="card">
          Inicia sesión en{' '}
          <Link className="link" to="/datos">
            Datos
          </Link>{' '}
          para ver los apuntes.
        </p>
      ) : load?.state === 'error' ? (
        <p className="card" role="alert">
          No se han podido cargar los apuntes: {load.message}
        </p>
      ) : !notes ? (
        <p className="muted">Cargando los apuntes…</p>
      ) : notes.length === 0 ? (
        <p className="card muted">
          Todavía no hay apuntes subidos. Se suben desde el panel de Supabase, en el almacén
          «apuntes» (el README explica cómo).
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="notes-search">
              Buscar por título
            </label>
            <input
              id="notes-search"
              type="search"
              className="input max-w-md"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {groups.length === 0 && <p className="card muted">Ningún apunte coincide.</p>}
          {groups.map((g) => (
            <section key={g.folder} className="card space-y-2">
              <h2 className="section-title">{g.label}</h2>
              <ol className="space-y-1.5">
                {g.entries.map((e) => (
                  <li key={e.path} className="flex flex-wrap items-center gap-2">
                    <a
                      className="link"
                      href={urls.get(e.path)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {e.title}
                    </a>
                    {e.ai && <span className="badge badge-warning">IA</span>}
                  </li>
                ))}
              </ol>
            </section>
          ))}
          <p className="muted text-sm">
            Los enlaces caducan a las 4 horas; si alguno deja de abrir, recarga la página.
          </p>
        </>
      )}
    </div>
  );
}
