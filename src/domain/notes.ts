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

function isAi(path: string): boolean {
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
      ai: isAi(f.path),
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
