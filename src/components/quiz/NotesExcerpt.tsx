import { useId, useState } from 'react';
import { listNotes, type RemoteNotes } from '../../data/remote';
import { isAiNote, noteTitle, pdfPageLink } from '../../domain/notes';
import { useQuestionNotes } from '../../hooks/useQuestionNotes';

type Links =
  { state: 'loading' } | { state: 'error'; message: string } | ({ state: 'ready' } & RemoteNotes);

/**
 * "Ver en los apuntes": unfolds in place the passage of the private notes that explains the
 * question, with a link to the PDF at its page. Render it only once the answer is corrected.
 * Nothing appears without a session or without an excerpt for the question.
 */
export function NotesExcerpt({ questionId }: { questionId: string }) {
  const notes = useQuestionNotes(questionId);
  const [open, setOpen] = useState(false);
  const [links, setLinks] = useState<Links | null>(null);
  const panelId = useId();
  if (notes.length === 0) return null;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (!next || links?.state === 'ready' || links?.state === 'loading') return;
    setLinks({ state: 'loading' });
    // The signed links come from the cached listing of the Apuntes page.
    listNotes().then(
      (list) => setLinks({ state: 'ready', ...list }),
      (e: unknown) =>
        setLinks({ state: 'error', message: e instanceof Error ? e.message : String(e) }),
    );
  };

  const urls = links?.state === 'ready' ? new Map(links.notes.map((n) => [n.path, n.url])) : null;
  return (
    <div className="mt-3">
      <button
        type="button"
        className="btn btn-ghost"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        {open ? 'Ocultar los apuntes' : 'Ver en los apuntes'}
      </button>
      {open && (
        <div id={panelId} className="mt-2 space-y-3">
          {notes.map((n, i) => {
            const url = urls?.get(n.path);
            const title =
              (links?.state === 'ready' ? links.titles.get(n.path) : undefined) ??
              noteTitle(n.path);
            return (
              <figure key={i} className="border-l-2 border-brand-300 pl-3 dark:border-brand-700">
                <blockquote className="text-sm whitespace-pre-line text-slate-700 dark:text-slate-300">
                  {n.excerpt}
                </blockquote>
                <figcaption className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="muted">{title}</span>
                  {isAiNote(n.path) && <span className="badge badge-warning">IA</span>}
                  {url ? (
                    <a
                      className="link"
                      href={pdfPageLink(url, n.page)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Abrir el PDF (página {n.page})
                    </a>
                  ) : links?.state === 'loading' ? (
                    <span className="muted">Preparando el enlace…</span>
                  ) : (
                    <span className="muted">Página {n.page}</span>
                  )}
                </figcaption>
              </figure>
            );
          })}
          {links?.state === 'error' && (
            <p className="muted text-sm" role="alert">
              No se ha podido preparar el enlace al PDF: {links.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
