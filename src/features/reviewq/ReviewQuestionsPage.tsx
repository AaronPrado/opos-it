import { useEffect, useMemo, useState } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { saveSettings, useSettings } from '../../hooks/useSettings';
import { InlineMarkdown, Markdown } from '../../components/Markdown';
import { OPTION_LETTERS } from '../../domain/presentation';
import { db } from '../../data/db';
import { downloadJson } from '../../data/backup';
import { remoteConfigured, syncNow } from '../../data/remote';
import { catalog as repositoryCatalog } from '../../content/appCatalog';
import type { QuestionSource, QuestionStatus } from '../../schemas/content';

const STATUS_LABEL: Record<QuestionStatus, string> = {
  unverified: 'Sin verificar',
  verified: 'Verificada',
  discarded: 'Descartada',
};

function sourceLabel(s: QuestionSource | undefined): string {
  if (!s) return 'Sin autoría';
  if (s.type === 'ai') return 'Generada por IA';
  if (s.type === 'own') return `Propia${s.author ? ` (${s.author})` : ''}`;
  return `Oficial: ${s.body} ${s.year}${s.number ? `, pregunta ${s.number}` : ''}`;
}

export function ReviewQuestionsPage() {
  const catalog = useCatalog();
  const settings = useSettings();
  const [moduleId, setModuleId] = useState('');
  const [status, setStatus] = useState<QuestionStatus | ''>('unverified');
  const [source, setSource] = useState<QuestionSource['type'] | 'none' | ''>('');
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');

  // Snapshot of ids for the current filter, so reviewed questions do not vanish from under
  // you. It is recomputed only when the filter changes (state adjusted during render).
  const filterKey = `${moduleId}|${status}|${source}`;
  const computeIds = () =>
    catalog.questions
      .filter(
        (q) =>
          (!moduleId || q.moduleId === moduleId) &&
          (!status || q.status === status) &&
          (!source || (q.source?.type ?? 'none') === source),
      )
      .map((q) => q.id);
  const [snapshot, setSnapshot] = useState(() => ({ key: filterKey, ids: computeIds() }));
  if (snapshot.key !== filterKey) {
    setSnapshot({ key: filterKey, ids: computeIds() });
    setIndex(0);
  }
  const ids = snapshot.ids;

  const counts = useMemo(() => {
    const c = { unverified: 0, verified: 0, discarded: 0 };
    for (const q of catalog.questions) c[q.status]++;
    return c;
  }, [catalog]);

  const q = ids[index] ? catalog.questionsById.get(ids[index]!) : undefined;
  const reviewer = settings.reviewerName.trim();

  async function review(next: QuestionStatus) {
    if (!q) return;
    if (!reviewer) {
      setMessage('Escribe tu nombre (arriba, en «Tu nombre») antes de verificar o descartar.');
      return;
    }
    await db.reviews.add({
      questionId: q.id,
      status: next,
      by: reviewer,
      at: new Date().toISOString(),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    setMessage(`${q.id}: ${STATUS_LABEL[next].toLowerCase()}.`);
    setNote('');
    setIndex((i) => Math.min(i + 1, ids.length - 1));
    if (remoteConfigured)
      syncNow(db, new Set(repositoryCatalog.questionsById.keys())).catch(() => undefined);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'v') void review('verified');
      else if (k === 'x') void review('discarded');
      else if (k === 'u') void review('unverified');
      else if (k === 'arrowright') setIndex((i) => Math.min(i + 1, Math.max(0, ids.length - 1)));
      else if (k === 'arrowleft') setIndex((i) => Math.max(0, i - 1));
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-4">
      <h1 className="page-title">Revisión de preguntas</h1>
      <p className="page-lead">
        Comprueba cada pregunta: que la respuesta marcada sea correcta, que las demás sean
        incorrectas y que la explicación no contenga errores. Las preguntas generadas por IA
        empiezan sin verificar. Verificadas: {counts.verified} · sin verificar: {counts.unverified}{' '}
        · descartadas: {counts.discarded}. Las descartadas no aparecen en ningún test.
      </p>

      <div className="card flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="reviewer">
            Tu nombre
          </label>
          <input
            id="reviewer"
            className="input"
            placeholder="Por ejemplo, Aarón"
            aria-describedby="reviewer-hint"
            value={settings.reviewerName}
            maxLength={60}
            onChange={(e) => {
              const reviewerName = e.target.value;
              void saveSettings((s) => ({ ...s, reviewerName }));
            }}
          />
          <span id="reviewer-hint" className="text-xs text-slate-500 dark:text-slate-400">
            Aparece junto a tus revisiones para que los demás sepan quién revisó cada pregunta.
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="r-module">
            Módulo
          </label>
          <select
            id="r-module"
            className="input"
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
          >
            <option value="">Todos</option>
            {catalog.modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="r-status">
            Estado
          </label>
          <select
            id="r-status"
            className="input"
            value={status}
            onChange={(e) => setStatus(e.target.value as QuestionStatus | '')}
          >
            <option value="">Todos</option>
            {(Object.keys(STATUS_LABEL) as QuestionStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="r-source">
            Procedencia
          </label>
          <select
            id="r-source"
            className="input"
            value={source}
            onChange={(e) => setSource(e.target.value as QuestionSource['type'] | 'none' | '')}
          >
            <option value="">Todas</option>
            <option value="none">Sin autoría</option>
            <option value="ai">IA</option>
            <option value="own">Propias</option>
            <option value="official">Oficiales</option>
          </select>
        </div>
        <button
          type="button"
          className="btn ml-auto"
          onClick={async () =>
            downloadJson('opos-it-revisiones.json', { reviews: await db.reviews.toArray() })
          }
        >
          Exportar revisiones
        </button>
      </div>

      {message && (
        <p className="muted" aria-live="polite">
          {message}
        </p>
      )}

      {!q ? (
        <p className="card muted">No hay preguntas con estos filtros.</p>
      ) : (
        <article className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">
              {index + 1} de {ids.length} · {q.id}
            </span>
            <span className="muted">
              {catalog.modulesById.get(q.moduleId)?.name} · dificultad {q.difficulty} ·{' '}
              {sourceLabel(q.source)}
            </span>
          </div>
          <p className="text-sm">
            Estado actual: <strong>{STATUS_LABEL[q.status]}</strong>
            {q.review && (
              <span className="muted">
                {' '}
                ({q.review.by}, {new Date(q.review.at).toLocaleDateString('es-ES')}
                {q.review.note ? `: ${q.review.note}` : ''})
              </span>
            )}
          </p>
          <Markdown>{q.stem}</Markdown>
          <ol className="space-y-1">
            {q.options.map((o, i) => (
              <li
                key={i}
                className={`rounded border px-2 py-1 ${
                  i === q.correct
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <span className="font-mono font-semibold">{OPTION_LETTERS[i]}.</span>{' '}
                <InlineMarkdown>{o}</InlineMarkdown>
                {i === q.correct && (
                  <span className="ml-2 text-sm text-emerald-700 dark:text-emerald-400">
                    Correcta
                  </span>
                )}
              </li>
            ))}
          </ol>
          <div className="border-t border-slate-200 pt-2 dark:border-slate-800">
            <Markdown>{q.explanation}</Markdown>
          </div>
          {q.tags.length > 0 && <p className="muted">Etiquetas: {q.tags.join(', ')}</p>}
          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="r-note">
              Nota (opcional: qué está mal o qué has comprobado)
            </label>
            <textarea
              id="r-note"
              className="input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void review('verified')}
            >
              Verificar <span className="kbd">V</span>
            </button>
            <button type="button" className="btn" onClick={() => void review('discarded')}>
              Descartar <span className="kbd">X</span>
            </button>
            <button type="button" className="btn" onClick={() => void review('unverified')}>
              Dejar sin verificar <span className="kbd">U</span>
            </button>
            <span className="ml-auto flex gap-2">
              <button
                type="button"
                className="btn"
                disabled={index === 0}
                onClick={() => setIndex(index - 1)}
              >
                Anterior <span className="kbd">&larr;</span>
              </button>
              <button
                type="button"
                className="btn"
                disabled={index >= ids.length - 1}
                onClick={() => setIndex(index + 1)}
              >
                Siguiente <span className="kbd">&rarr;</span>
              </button>
            </span>
          </div>
        </article>
      )}
      <p className="muted">
        Las revisiones se guardan en este navegador y, si la sincronización está activada, se
        comparten con el resto. Para consolidarlas en el repositorio: «Exportar revisiones» y{' '}
        <code>npm run apply:review -- opos-it-revisiones.json</code>.
      </p>
    </div>
  );
}
