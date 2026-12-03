/** A PDF of the study notes stored in the private "apuntes" bucket. */
export interface NoteFile {
  /** Path inside the bucket, e.g. "comunes/bdd/02-Modelo entidad-relación_ ejemplos.pdf". */
  path: string;
}

export interface NoteEntry {
  path: string;
  title: string;
  /** Written by AI (files under ia/ or with "(IA)" in the name). */
  ai: boolean;
}

export interface NoteGroup {
  /** Folder of the files, e.g. "comunes/bdd". */
  folder: string;
  /** Module id of the syllabus the folder belongs to, when known. */
  moduleId: string | null;
  label: string;
  entries: NoteEntry[];
}

/** Folders of the notes repository and the syllabus module each one covers. */
export const NOTE_FOLDER_MODULES: Readonly<Record<string, string>> = {
  'comunes/sistemas': 'si',
  'comunes/bdd': 'bd',
  'comunes/programacion': 'prog',
  'comunes/code': 'ed',
  'dam/acda': 'ad',
  'dam/di': 'di',
  'dam/psp': 'psp',
  'dam/sge': 'sge',
  'daw/diw': 'diw',
  'daw/dwec': 'dwec',
  'daw/dwes': 'dwes',
  'daw/desp': 'desp',
};

const AI_FOLDER = 'ia';

/** File in the bucket root with the readable title of each PDF (storage keys are ASCII only). */
export const NOTES_INDEX = 'index.json';

/** Storage keys only allow ASCII: accents are dropped ("relación" becomes "relacion"). */
export function storageKey(path: string): string {
  return path.normalize('NFD').replace(/\p{Mn}/gu, '');
}

/** Reads the titles index, ignoring anything that does not look like one. */
export function parseNotesIndex(json: unknown): Map<string, string> {
  const titles = (json as { titles?: unknown } | null)?.titles;
  if (!titles || typeof titles !== 'object') return new Map();
  return new Map(
    Object.entries(titles as Record<string, unknown>).filter(
      (e): e is [string, string] => typeof e[1] === 'string' && e[1].trim() !== '',
    ),
  );
}

function folderOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/**
 * Readable title from a file name: "02-Modelo entidad-relación_ ejemplos.pdf" becomes
 * "Modelo entidad-relación: ejemplos". The "_ " comes from a ":" the file system did not allow.
 */
export function noteTitle(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1).replace(/\.pdf$/i, '');
  return name
    .replace(/^\d+\s*-\s*/, '')
    .replace(/\s*\(IA\)\s*$/i, '')
    .replace(/_ /g, ': ')
    .replace(/_/g, ' ')
    .trim();
}

/** Whether a PDF was written by AI (folder ia/ or "(IA)" in the name). */
export function isAiNote(path: string): boolean {
  return folderOf(path).split('/')[0] === AI_FOLDER || /\(IA\)\.pdf$/i.test(path);
}

/**
 * Groups the PDFs by folder, in the order of the syllabus modules (unknown folders after them
 * and the AI notes last). Files keep the order of their numeric prefix.
 */
export function groupNotes(
  files: readonly NoteFile[],
  moduleOrder: readonly { id: string; name: string }[],
  titles: ReadonlyMap<string, string> = new Map(),
): NoteGroup[] {
  const byFolder = new Map<string, NoteEntry[]>();
  for (const f of files) {
    if (!/\.pdf$/i.test(f.path)) continue;
    const folder = folderOf(f.path);
    const list = byFolder.get(folder) ?? [];
    list.push({
      path: f.path,
      title: titles.get(f.path) ?? noteTitle(f.path),
      ai: isAiNote(f.path),
    });
    byFolder.set(folder, list);
  }
  const position = new Map(moduleOrder.map((m, i) => [m.id, i]));
  const names = new Map(moduleOrder.map((m) => [m.id, m.name]));
  const rank = (g: NoteGroup) =>
    g.folder === AI_FOLDER
      ? Number.MAX_SAFE_INTEGER
      : g.moduleId !== null && position.has(g.moduleId)
        ? position.get(g.moduleId)!
        : moduleOrder.length;
  const collator = new Intl.Collator('es', { numeric: true });
  return [...byFolder.entries()]
    .map(([folder, entries]): NoteGroup => {
      const moduleId = NOTE_FOLDER_MODULES[folder] ?? null;
      const label =
        folder === AI_FOLDER
          ? 'Complementos escritos por IA'
          : ((moduleId && names.get(moduleId)) ?? (folder || 'Otros'));
      entries.sort((a, b) => collator.compare(a.path, b.path));
      return { folder, moduleId, label, entries };
    })
    .sort((a, b) => rank(a) - rank(b) || collator.compare(a.folder, b.folder));
}

/** File in the bucket root with the excerpts of the notes that explain each question. */
export const QUESTION_NOTES = 'fragmentos.json';
/** An excerpt longer than this is no longer a fragment: the whole page is a click away. */
export const EXCERPT_MAX_LENGTH = 900;
/** At most this many excerpts per question. */
export const EXCERPTS_PER_QUESTION = 2;

/** Literal passage of a PDF page that explains the answer to a question. */
export interface QuestionNote {
  /** Storage key of the PDF in the bucket (ASCII), or the readable path in the source file. */
  path: string;
  /** 1-based page of the PDF. */
  page: number;
  excerpt: string;
}

function isQuestionNote(e: unknown): e is QuestionNote {
  const n = e as Partial<QuestionNote> | null;
  return (
    !!n &&
    typeof n.path === 'string' &&
    n.path.trim() !== '' &&
    Number.isInteger(n.page) &&
    n.page! >= 1 &&
    typeof n.excerpt === 'string' &&
    n.excerpt.trim() !== '' &&
    n.excerpt.length <= EXCERPT_MAX_LENGTH
  );
}

/**
 * Reads the excerpts file ({ version, fragments: { questionId: QuestionNote[] } }), keeping
 * only the well-formed entries: a broken entry never hides the others.
 */
export function parseQuestionNotes(json: unknown): Map<string, QuestionNote[]> {
  const fragments = (json as { fragments?: unknown } | null)?.fragments;
  const result = new Map<string, QuestionNote[]>();
  if (!fragments || typeof fragments !== 'object' || Array.isArray(fragments)) return result;
  for (const [id, list] of Object.entries(fragments as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const valid = list
      .filter(isQuestionNote)
      .slice(0, EXCERPTS_PER_QUESTION)
      .map(({ path, page, excerpt }) => ({ path, page, excerpt: excerpt.trim() }));
    if (valid.length) result.set(id, valid);
  }
  return result;
}

/**
 * Checks the excerpts before uploading them: every question and PDF must exist, every page
 * must be a positive integer (and within the PDF when its page count is known) and every
 * excerpt must have text without being too long. Returns one message per problem.
 */
export function checkQuestionNotes(
  fragments: unknown,
  questionIds: ReadonlySet<string>,
  pdfPaths: ReadonlySet<string> | ReadonlyMap<string, number>,
): string[] {
  if (!fragments || typeof fragments !== 'object' || Array.isArray(fragments))
    return ['«fragments» debe ser un objeto con una lista por pregunta'];
  const errors: string[] = [];
  for (const [id, list] of Object.entries(fragments as Record<string, unknown>)) {
    if (!questionIds.has(id)) errors.push(`${id}: la pregunta no existe`);
    if (!Array.isArray(list) || list.length === 0) {
      errors.push(`${id}: debe tener una lista con al menos un fragmento`);
      continue;
    }
    if (list.length > EXCERPTS_PER_QUESTION)
      errors.push(`${id}: tiene ${list.length} fragmentos (máximo ${EXCERPTS_PER_QUESTION})`);
    list.forEach((raw: unknown, i) => {
      const e = (raw ?? {}) as Partial<Record<keyof QuestionNote, unknown>>;
      const where = `${id} [${i + 1}]`;
      const path = typeof e.path === 'string' ? e.path : '';
      if (!pdfPaths.has(path)) errors.push(`${where}: no existe el PDF «${path}»`);
      const pages =
        pdfPaths instanceof Map ? (pdfPaths.get(path) as number | undefined) : undefined;
      if (
        typeof e.page !== 'number' ||
        !Number.isInteger(e.page) ||
        e.page < 1 ||
        (pages !== undefined && e.page > pages)
      )
        errors.push(`${where}: página no válida (${String(e.page)})`);
      const excerpt = typeof e.excerpt === 'string' ? e.excerpt.trim() : '';
      if (!excerpt) errors.push(`${where}: el fragmento está vacío`);
      else if (excerpt.length > EXCERPT_MAX_LENGTH)
        errors.push(
          `${where}: el fragmento tiene ${excerpt.length} caracteres (máximo ${EXCERPT_MAX_LENGTH})`,
        );
    });
  }
  return errors;
}

/** Link to a page of a PDF: browsers' viewers read "#page=N" (some phone viewers ignore it). */
export function pdfPageLink(url: string, page: number): string {
  const base = url.replace(/#.*$/, '');
  return `${base}#page=${Math.max(1, Math.trunc(page))}`;
}
