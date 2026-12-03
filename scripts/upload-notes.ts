/**
 * Uploads the study notes (PDF) to the private "apuntes" bucket of Supabase Storage.
 *
 *   SUPABASE_URL=https://<id>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… \
 *     npm run upload:notes -- ../apuntes [--only-fragments | --check]
 *
 * The folder structure is kept (comunes/bdd/…, dam/…, daw/…, ia/…). Storage keys only accept
 * ASCII, so accents are dropped from the keys and the readable titles go to index.json in the
 * bucket root, which the app reads. Existing files are replaced.
 *
 * If the folder has fragmentos.json (excerpts of the notes for each question, with readable
 * paths relative to the folder), it is checked against content/questions and the PDFs of the
 * folder, its paths are turned into storage keys and it is uploaded next to index.json. With
 * errors nothing is uploaded and the script ends with code 1.
 *
 *   --only-fragments  uploads only fragmentos.json (the PDFs and the index are already there)
 *   --check           only checks fragmentos.json; needs no credentials
 *
 * Use the secret key only on your computer: never in the app or in the repository.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  NOTES_INDEX,
  QUESTION_NOTES,
  checkQuestionNotes,
  noteTitle,
  storageKey,
} from '../src/domain/notes';
import { loadContentFiles } from './content-files';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const onlyFragments = args.includes('--only-fragments');
const checkOnly = args.includes('--check');
const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SECRET_KEY;
if (!dir || (!checkOnly && (!url || !key))) {
  console.error(
    'Uso: SUPABASE_URL=https://<id>.supabase.co SUPABASE_SECRET_KEY=… npm run upload:notes -- carpeta-de-apuntes [--only-fragments | --check]',
  );
  process.exit(1);
}

function pdfs(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return name.startsWith('.') ? [] : pdfs(path);
    return /\.pdf$/i.test(name) ? [path] : [];
  });
}

function questionIds(): Set<string> {
  const ids = new Set<string>();
  for (const file of loadContentFiles().questionFiles) {
    const data = file.data as { questions?: { id?: unknown }[] };
    for (const q of data.questions ?? []) if (typeof q.id === 'string') ids.add(q.id);
  }
  return ids;
}

/** Checked fragmentos.json with storage keys, or null when the folder has none. */
function fragmentsFile(files: readonly string[]): Uint8Array<ArrayBuffer> | null {
  const source = join(dir!, QUESTION_NOTES);
  if (!existsSync(source)) return null;
  let json: { fragments?: unknown };
  try {
    json = JSON.parse(readFileSync(source, 'utf8')) as { fragments?: unknown };
  } catch (e) {
    console.error(`${QUESTION_NOTES}: no es JSON válido (${(e as Error).message})`);
    process.exit(1);
  }
  const paths = new Set(files.map((f) => relative(dir!, f).split(sep).join('/')));
  const errors = checkQuestionNotes(json.fragments, questionIds(), paths);
  if (errors.length) {
    for (const e of errors) console.error('error', e);
    console.error(`${QUESTION_NOTES}: ${errors.length} errores; no se sube nada.`);
    process.exit(1);
  }
  const fragments = Object.fromEntries(
    Object.entries(json.fragments as Record<string, { path: string }[]>).map(([id, list]) => [
      id,
      list.map((e) => ({ ...e, path: storageKey(e.path) })),
    ]),
  );
  console.log(`${QUESTION_NOTES}: ${Object.keys(fragments).length} preguntas con fragmento.`);
  return new TextEncoder().encode(JSON.stringify({ version: 1, fragments }));
}

async function put(
  objectKey: string,
  body: Uint8Array<ArrayBuffer>,
  contentType: string,
): Promise<void> {
  const target = `${url}/storage/v1/object/apuntes/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  const res = await fetch(target, {
    method: 'POST',
    headers: { apikey: key!, 'Content-Type': contentType, 'x-upsert': 'true' },
    body,
  });
  if (!res.ok) throw new Error(`${objectKey}: ${res.status} ${await res.text()}`);
}

const files = pdfs(dir);
// Checked first: with errors, not even the PDFs are uploaded.
const fragments = fragmentsFile(files);
if (checkOnly) {
  if (!fragments) console.log(`No hay ${QUESTION_NOTES} en la carpeta.`);
  process.exit(0);
}
if (onlyFragments && !fragments) {
  console.error(`No hay ${QUESTION_NOTES} en la carpeta.`);
  process.exit(1);
}

let failed = 0;
if (!onlyFragments) {
  const titles: Record<string, string> = {};
  for (const file of files) {
    const rel = relative(dir, file).split(sep).join('/');
    const objectKey = storageKey(rel);
    try {
      await put(objectKey, new Uint8Array(readFileSync(file)), 'application/pdf');
      titles[objectKey] = noteTitle(rel);
      console.log('subido', objectKey);
    } catch (e) {
      failed++;
      console.error('error', e instanceof Error ? e.message : e);
    }
  }
  await put(
    NOTES_INDEX,
    new TextEncoder().encode(JSON.stringify({ version: 1, titles }, null, 1)),
    'application/json',
  );
  console.log(
    `${files.length - failed} de ${files.length} PDF subidos; índice de títulos actualizado.`,
  );
}
if (fragments) {
  try {
    await put(QUESTION_NOTES, fragments, 'application/json');
    console.log(`${QUESTION_NOTES} subido.`);
  } catch (e) {
    failed++;
    console.error('error', e instanceof Error ? e.message : e);
  }
}
if (failed) process.exit(1);
