/**
 * Converts a simple CSV into questions in the repository format.
 *
 *   npm run import:questions -- preguntas.csv           # prints the JSON
 *   npm run import:questions -- preguntas.csv --write   # appends to content/questions/<module>.json
 *
 * Columns: enunciado, A, B, C, D, correcta (A-D), módulo, tema, fuente[, explicación]
 * Fuente: "ia", "propia" or "ORGANISMO AÑO NÚMERO" (e.g. "INAP 2019 12").
 * Rows without explanation are kept with an empty one: validate:content will fail until
 * you write it, so no question is committed without an explanation.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ModulesFileSchema, QuestionFileSchema, type Question } from '../src/schemas/content';
import { csvToQuestions } from '../src/content/csvImport';
import { CONTENT_DIR, loadContentFiles } from './content-files';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const write = args.includes('--write');
if (!file) {
  console.error('Uso: npm run import:questions -- fichero.csv [--write]');
  process.exit(1);
}

const input = loadContentFiles();
const { modules } = ModulesFileSchema.parse(input.modules.data);
const existing = input.questionFiles.flatMap((f) =>
  QuestionFileSchema.parse(f.data).questions.map((q) => q.id),
);
const result = csvToQuestions(readFileSync(file, 'utf8'), modules, existing, {
  requireExplanation: false,
});

for (const e of result.errors) console.error(`error: ${e}`);
if (result.missingExplanation.length)
  console.warn(
    `aviso: ${result.missingExplanation.length} preguntas sin explicación (${result.missingExplanation.join(', ')}). ` +
      'Escríbela antes de hacer commit: validate:content fallará mientras falte.',
  );

if (!write) {
  console.log(JSON.stringify({ questions: result.questions }, null, 2));
} else {
  const byModule = new Map<string, Question[]>();
  for (const q of result.questions)
    byModule.set(q.moduleId, [...(byModule.get(q.moduleId) ?? []), q]);
  for (const [moduleId, qs] of byModule) {
    const path = join(CONTENT_DIR, 'questions', `${moduleId}.json`);
    const current = existsSync(path)
      ? (JSON.parse(readFileSync(path, 'utf8')) as { moduleId: string; questions: Question[] })
      : { moduleId, questions: [] };
    current.questions.push(...qs);
    writeFileSync(path, JSON.stringify(current, null, 2) + '\n');
    console.log(`${path}: añadidas ${qs.length} preguntas`);
  }
}
console.error(
  `\n${result.questions.length} preguntas convertidas, ${result.errors.length} filas con errores.`,
);
process.exit(result.errors.length ? 1 : 0);
