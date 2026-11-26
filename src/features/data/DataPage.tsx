import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCatalog } from '../../hooks/useCatalog';
import { useRemoteUser } from '../../hooks/useRemote';
import { catalog as repositoryCatalog } from '../../content/appCatalog';
import { parseQuestionsJson } from '../../content/jsonImport';
import { csvToQuestions } from '../../content/csvImport';
import { db, type LocalQuestion } from '../../data/db';
import { downloadJson, exportBackup, importBackup, parseBackup } from '../../data/backup';
import { signIn, signOut, syncNow, type SyncReport } from '../../data/remote';
import type { Question } from '../../schemas/content';

const NO_LOCAL: LocalQuestion[] = [];
const today = () => new Date().toISOString().slice(0, 10);

export function DataPage() {
  const catalog = useCatalog();
  const local = useLiveQuery(() => db.localQuestions.toArray(), [], NO_LOCAL);
  const remote = useRemoteUser();
  const [preview, setPreview] = useState<{
    file: string;
    questions: Question[];
    errors: string[];
  } | null>(null);
  const [exportModule, setExportModule] = useState('');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [report, setReport] = useState<SyncReport | null>(null);
  const repositoryIds = new Set(repositoryCatalog.questionsById.keys());

  async function onQuestionsFile(file: File) {
    const text = await file.text();
    const existing = new Set(catalog.questionsById.keys());
    const result = file.name.toLowerCase().endsWith('.csv')
      ? csvToQuestions(text, catalog.modules, existing)
      : parseQuestionsJson(text, catalog.modules, existing);
    setPreview({ file: file.name, questions: result.questions, errors: result.errors });
  }

  async function confirmImport() {
    if (!preview) return;
    const now = new Date().toISOString();
    await db.localQuestions.bulkAdd(
      preview.questions.map((q) => ({
        id: q.id,
        moduleId: q.moduleId,
        question: q,
        importedAt: now,
      })),
    );
    setMessage(`Se han importado ${preview.questions.length} preguntas.`);
    setPreview(null);
    if (remote.email) void runSync();
  }

  async function runSync() {
    setSyncing(true);
    setMessage('');
    try {
      setReport(await syncNow(db, repositoryIds));
    } catch (e) {
      setMessage((e as Error).message);
    }
    setSyncing(false);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Datos</h1>
      {message && (
        <p className="card" aria-live="polite">
          {message}
        </p>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold">Importar preguntas</h2>
        <p className="muted">
          Admite un fichero JSON con el formato del banco (un fichero de módulo, un objeto con
          <code> questions</code> o una lista) o un CSV con las columnas: enunciado, A, B, C, D,
          correcta (A–D), módulo, tema, fuente («ia», «propia» u «ORGANISMO AÑO NÚMERO») y
          explicación. En el CSV, los ids se asignan solos. Cada pregunta se valida igual que el
          contenido del repositorio, y todas entran como «sin verificar» salvo que el JSON diga otra
          cosa con su revisión.
        </p>
        <input
          type="file"
          accept=".json,.csv,application/json,text/csv"
          className="text-sm"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onQuestionsFile(file);
            e.target.value = '';
          }}
        />
        {preview && (
          <div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
            <p>
              {preview.file}: <strong>{preview.questions.length}</strong> preguntas válidas y{' '}
              <strong>{preview.errors.length}</strong> con errores.
            </p>
            {preview.errors.length > 0 && (
              <ul className="max-h-48 list-disc overflow-y-auto pl-5 text-sm text-red-700 dark:text-red-400">
                {preview.errors.slice(0, 100).map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!preview.questions.length}
                onClick={() => void confirmImport()}
              >
                Importar {preview.questions.length} preguntas
              </button>
              <button type="button" className="btn" onClick={() => setPreview(null)}>
                Cancelar
              </button>
            </div>
          </div>
        )}
        <p className="text-sm">
          Preguntas importadas en este navegador: <strong>{local.length}</strong>
          {local.length > 0 &&
            ` (${[...new Set(local.map((q) => q.moduleId))]
              .map((m) => `${m}: ${local.filter((q) => q.moduleId === m).length}`)
              .join(', ')})`}
        </p>
        {local.length > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (
                window.confirm(
                  'Se eliminarán las preguntas importadas de este navegador. Si estaban sincronizadas, volverán en la próxima sincronización. ¿Continuar?',
                )
              )
                void db.localQuestions.clear();
            }}
          >
            Eliminar las preguntas importadas
          </button>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Exportar preguntas</h2>
        <p className="muted">
          Descarga el banco con el estado de revisión actual, en el formato de{' '}
          <code>content/questions/&lt;módulo&gt;.json</code>. Sirve para pasar las preguntas
          importadas al repositorio.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Módulo a exportar"
            className="input"
            value={exportModule}
            onChange={(e) => setExportModule(e.target.value)}
          >
            <option value="">Todos los módulos</option>
            {catalog.modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const questions = catalog.questions.filter(
                (q) => !exportModule || q.moduleId === exportModule,
              );
              downloadJson(
                exportModule ? `${exportModule}.json` : `opos-it-preguntas-${today()}.json`,
                exportModule ? { moduleId: exportModule, questions } : { questions },
              );
            }}
          >
            Exportar JSON
          </button>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Copia de seguridad del progreso</h2>
        <p className="muted">
          Incluye respuestas, sesiones, falladas, repaso, ejercicios, ajustes, revisiones y
          preguntas importadas. Al restaurar se sustituye todo lo que hay en este navegador.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn"
            onClick={async () =>
              downloadJson(`opos-it-copia-${today()}.json`, await exportBackup(db))
            }
          >
            Descargar copia
          </button>
          <label className="btn cursor-pointer">
            Restaurar copia
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const { backup, error } = parseBackup(await file.text());
                if (error || !backup) return setMessage(error ?? 'Copia no válida.');
                if (
                  !window.confirm(
                    `Copia del ${new Date(backup.exportedAt).toLocaleString('es-ES')}. Se sustituirá todo tu progreso actual. ¿Continuar?`,
                  )
                )
                  return;
                await importBackup(db, backup);
                setMessage('Copia restaurada.');
              }}
            />
          </label>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Sincronización compartida</h2>
        {!remote.configured ? (
          <p className="muted">
            No está configurada. Sin ella todo funciona igual, pero las revisiones y las preguntas
            importadas se quedan en este navegador. El README explica cómo activarla con Supabase.
          </p>
        ) : remote.loading ? (
          <p className="muted">Comprobando la sesión…</p>
        ) : remote.email ? (
          <>
            <p>
              Conectado como <strong>{remote.email}</strong>. Se comparten las revisiones y las
              preguntas importadas; tu progreso personal no sale de este navegador.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary"
                disabled={syncing}
                onClick={() => void runSync()}
              >
                {syncing ? 'Sincronizando…' : 'Sincronizar ahora'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  await signOut();
                  await remote.refresh();
                }}
              >
                Cerrar sesión
              </button>
            </div>
            {report && (
              <p className="text-sm">
                Enviadas {report.pushedReviews} revisiones y {report.pushedQuestions} preguntas;
                recibidas {report.pulledReviews} revisiones y {report.pulledQuestions} preguntas.
                {report.invalidQuestions.length > 0 &&
                  ` Ignoradas por no ser válidas: ${report.invalidQuestions.join(', ')}.`}
              </p>
            )}
          </>
        ) : (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const error = await signIn(email.trim());
              setMessage(
                error
                  ? `No se ha podido enviar el enlace: ${error}`
                  : `Te hemos enviado un enlace de acceso a ${email.trim()}.`,
              );
            }}
          >
            <div className="flex flex-col gap-1">
              <label className="label" htmlFor="sync-email">
                Correo (debe estar invitado en el proyecto)
              </label>
              <input
                id="sync-email"
                type="email"
                required
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Enviar enlace de acceso
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
