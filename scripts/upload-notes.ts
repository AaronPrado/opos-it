/**
 * Uploads the study notes (PDF) to the private "apuntes" bucket of Supabase Storage.
 *
 *   SUPABASE_URL=https://<id>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… \
 *     npm run upload:notes -- ../apuntes
 *
 * The folder structure is kept (comunes/bdd/…, dam/…, daw/…, ia/…). Storage keys only accept
 * ASCII, so accents are dropped from the keys and the readable titles go to index.json in the
 * bucket root, which the app reads. Existing files are replaced. Use the secret key only on
 * your computer: never in the app or in the repository.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { NOTES_INDEX, noteTitle, storageKey } from '../src/domain/notes';

const dir = process.argv[2];
const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SECRET_KEY;
if (!dir || !url || !key) {
  console.error(
    'Uso: SUPABASE_URL=https://<id>.supabase.co SUPABASE_SECRET_KEY=… npm run upload:notes -- carpeta-de-apuntes',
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

const titles: Record<string, string> = {};
const files = pdfs(dir);
let failed = 0;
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
if (failed) process.exit(1);
