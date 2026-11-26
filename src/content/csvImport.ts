import {
  QuestionSchema,
  type Module,
  type Question,
  type QuestionSource,
} from '../schemas/content';
import { checkQuestion } from './validate';

/** Minimal RFC 4180 parser: commas or semicolons, quoted fields, "" escapes, CRLF or LF. */
export function parseCsv(text: string, delimiter?: ',' | ';'): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const sep =
    delimiter ??
    ((firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== '')) rows.push(row);
  return rows;
}

/** "ia" / "propia" / "INAP 2019 12" / "INAP 2019 #12". */
export function parseSource(raw: string): QuestionSource | null {
  const s = raw.trim();
  const lower = s.toLowerCase();
  if (lower === 'ia' || lower === 'ai') return { type: 'ai' };
  if (lower === 'propia' || lower === 'own' || lower === '') return { type: 'own' };
  const m = /^(.+?)\s+(\d{4})(?:\s+(?:#|n\.?º?\s*)?(\d+))?$/i.exec(s);
  if (!m) return null;
  return {
    type: 'official',
    body: m[1]!.trim(),
    year: Number(m[2]),
    ...(m[3] ? { number: Number(m[3]) } : {}),
  };
}

function parseCorrect(raw: string, optionCount: number): number | null {
  const s = raw.trim().toUpperCase();
  const idx = /^[A-D]$/.test(s) ? s.charCodeAt(0) - 65 : /^[1-4]$/.test(s) ? Number(s) - 1 : -1;
  return idx >= 0 && idx < optionCount ? idx : null;
}

export interface CsvImportResult {
  questions: Question[];
  errors: string[];
  /** Rows imported with an empty explanation (only when it is not required). */
  missingExplanation: string[];
}

const HEADER = /^(enunciado|stem)$/i;

/**
 * Converts CSV rows (enunciado, A, B, C, D, correcta, módulo, tema, fuente[, explicación])
 * into questions. Ids continue after the highest existing number of each module.
 * With `requireExplanation: false` (CLI), rows without explanation are kept with an empty
 * one, so that `validate:content` forces you to write it before committing.
 */
export function csvToQuestions(
  text: string,
  modules: readonly Module[],
  existingIds: Iterable<string>,
  { requireExplanation = true }: { requireExplanation?: boolean } = {},
): CsvImportResult {
  const rows = parseCsv(text);
  if (rows[0] && HEADER.test(rows[0][0]!.trim())) rows.shift();
  const modulesById = new Map(modules.map((m) => [m.id, m]));
  const next = new Map<string, number>();
  for (const id of existingIds) {
    const m = /^([a-z0-9]+)-(\d+)$/.exec(id);
    if (m) next.set(m[1]!, Math.max(next.get(m[1]!) ?? 0, Number(m[2])));
  }
  const questions: Question[] = [];
  const errors: string[] = [];
  const missingExplanation: string[] = [];

  rows.forEach((cols, i) => {
    const line = i + 1;
    const [
      stem = '',
      a = '',
      b = '',
      c = '',
      d = '',
      correctRaw = '',
      moduleId = '',
      topicId = '',
      sourceRaw = '',
      explanation = '',
    ] = cols.map((x) => x.trim());
    const options = [a, b, c, d].filter((o) => o !== '');
    const fail = (msg: string) => void errors.push(`Fila ${line}: ${msg}`);

    if (options.length < 3) return fail('hacen falta al menos 3 opciones');
    const correct = parseCorrect(correctRaw, options.length);
    if (correct === null) return fail(`respuesta correcta "${correctRaw}" no válida (usa A–D)`);
    const source = parseSource(sourceRaw);
    if (!source)
      return fail(
        `fuente "${sourceRaw}" no reconocida (usa "ia", "propia" u "ORGANISMO AÑO NÚMERO")`,
      );
    if (!modulesById.has(moduleId)) return fail(`módulo "${moduleId}" desconocido`);
    if (!explanation && requireExplanation) return fail('falta la explicación');

    const n = (next.get(moduleId) ?? 0) + 1;
    const q: Question = {
      id: `${moduleId}-${String(n).padStart(3, '0')}`,
      moduleId,
      topicId,
      stem,
      options,
      correct,
      explanation,
      difficulty: 2,
      tags: [],
      source,
      status: 'unverified',
    };
    // Validate everything else even when the explanation is still empty.
    const parsed = QuestionSchema.safeParse({ ...q, explanation: explanation || '(pendiente)' });
    if (!parsed.success)
      return fail(
        parsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`).join('; '),
      );
    const problems = checkQuestion(q, modulesById);
    if (problems.length) return fail(problems.join('; '));
    next.set(moduleId, n);
    if (!explanation) missingExplanation.push(q.id);
    questions.push(q);
  });
  return { questions, errors, missingExplanation };
}
