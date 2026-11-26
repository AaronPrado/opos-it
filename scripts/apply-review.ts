/**
 * Applies reviews exported from the app ("Exportar revisiones") to the content files.
 *
 *   npm run apply:review -- opos-it-revisiones.json
 *
 * For each question, the latest review sets `status` and `review` ({ by, at, note }).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { latestReviews, type ReviewRecord } from '../src/content/overlay';
import { ROOT, loadContentFiles } from './content-files';
import type { Question } from '../src/schemas/content';

const file = process.argv[2];
if (!file) {
  console.error('Uso: npm run apply:review -- revisiones.json');
  process.exit(1);
}
const data = JSON.parse(readFileSync(file, 'utf8')) as { reviews?: ReviewRecord[] };
const latest = latestReviews(data.reviews ?? []);
const applied = new Set<string>();

for (const f of loadContentFiles().questionFiles) {
  const content = f.data as { moduleId: string; questions: Question[] };
  let changed = 0;
  content.questions = content.questions.map((q) => {
    const r = latest.get(q.id);
    if (!r) return q;
    applied.add(q.id);
    if (q.status === r.status && q.review?.at === r.at) return q;
    changed++;
    return {
      ...q,
      status: r.status,
      review: { by: r.by, at: r.at, ...(r.note ? { note: r.note } : {}) },
    };
  });
  if (changed) {
    writeFileSync(join(ROOT, f.path), JSON.stringify(content, null, 2) + '\n');
    console.log(`${f.path}: ${changed} preguntas actualizadas`);
  }
}
const missing = [...latest.keys()].filter((id) => !applied.has(id));
if (missing.length)
  console.warn(
    `aviso: ${missing.length} revisiones de preguntas que no están en el repositorio (importadas): ${missing.join(', ')}`,
  );
console.log(
  `${applied.size} revisiones aplicadas. Ejecuta npm run validate:content antes de hacer commit.`,
);
