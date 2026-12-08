import { z } from 'zod';
import {
  ExamProfileSchema,
  ModulesFileSchema,
  QuestionFileSchema,
  type Module,
  type Question,
} from '../schemas/content';

export interface RawFile {
  /** Path used in messages, e.g. "content/questions/bd.json". */
  path: string;
  data: unknown;
}

export interface ContentInput {
  modules: RawFile;
  questionFiles: RawFile[];
  exams: RawFile[];
}

export interface ValidationReport {
  errors: string[];
  warnings: string[];
  questionCount: number;
}

/**
 * True when the correct option stands out by its length (at least 30 % and 15 characters longer
 * than any other): learners then pick the longest option instead of learning the content.
 */
export function correctOptionStandsOut(options: readonly string[], correct: number): boolean {
  const own = options[correct]?.length ?? 0;
  const longestOther = Math.max(0, ...options.filter((_, i) => i !== correct).map((o) => o.length));
  return own >= longestOther * 1.3 && own - longestOther >= 15;
}

/** Case-sensitive on purpose: options such as `java` and `Java` are different answers. */
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');

const ORDER_DEPENDENT = /\b(todas|ninguna|ambas) (las|de las) (anteriores|opciones)\b/i;

function formatZodError(path: string, error: z.ZodError): string[] {
  return error.issues.map((i) => `${path}: ${i.path.join('.') || '(raíz)'}: ${i.message}`);
}

/** Checks a single question beyond its schema. Shared by the CLI validator and the in-app importer. */
export function checkQuestion(q: Question, modulesById: Map<string, Module>): string[] {
  const errors: string[] = [];
  const module = modulesById.get(q.moduleId);
  if (!module) errors.push(`${q.id}: módulo desconocido "${q.moduleId}"`);
  else if (!module.topics.some((t) => t.id === q.topicId))
    errors.push(`${q.id}: tema "${q.topicId}" no existe en el módulo "${q.moduleId}"`);

  const seen = new Set<string>();
  for (const option of q.options) {
    const key = normalize(option);
    if (seen.has(key)) errors.push(`${q.id}: opción repetida "${option}"`);
    seen.add(key);
  }
  if (q.source?.type === 'ai' && q.status === 'verified' && !q.review)
    errors.push(`${q.id}: una pregunta de IA solo puede estar verificada si tiene "review"`);
  if (q.tags.length !== new Set(q.tags).size) errors.push(`${q.id}: etiquetas repetidas`);
  return errors;
}

export function validateContent(input: ContentInput): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  let questionCount = 0;

  const modulesResult = ModulesFileSchema.safeParse(input.modules.data);
  if (!modulesResult.success) {
    errors.push(...formatZodError(input.modules.path, modulesResult.error));
    return { errors, warnings, questionCount };
  }
  const modules = modulesResult.data.modules;
  const modulesById = new Map(modules.map((m) => [m.id, m]));
  if (modulesById.size !== modules.length)
    errors.push(`${input.modules.path}: módulos con id repetido`);
  for (const m of modules) {
    const ids = m.topics.map((t) => t.id);
    if (new Set(ids).size !== ids.length)
      errors.push(`${input.modules.path}: temas repetidos en "${m.id}"`);
  }

  const questionIds = new Map<string, string>();
  const stems = new Map<string, string>();
  for (const file of input.questionFiles) {
    const parsed = QuestionFileSchema.safeParse(file.data);
    if (!parsed.success) {
      errors.push(...formatZodError(file.path, parsed.error));
      continue;
    }
    const expectedName = `${parsed.data.moduleId}.json`;
    if (!file.path.endsWith(expectedName))
      errors.push(`${file.path}: el fichero debería llamarse ${expectedName}`);
    for (const q of parsed.data.questions) {
      questionCount++;
      if (q.moduleId !== parsed.data.moduleId)
        errors.push(
          `${file.path}: ${q.id} tiene moduleId "${q.moduleId}" en un fichero de "${parsed.data.moduleId}"`,
        );
      const previous = questionIds.get(q.id);
      if (previous) errors.push(`${file.path}: id duplicado "${q.id}" (ya está en ${previous})`);
      questionIds.set(q.id, file.path);
      errors.push(...checkQuestion(q, modulesById).map((e) => `${file.path}: ${e}`));

      const stemKey = normalize(q.stem).toLowerCase();
      const sameStem = stems.get(stemKey);
      if (sameStem) warnings.push(`${file.path}: ${q.id} tiene el mismo enunciado que ${sameStem}`);
      stems.set(stemKey, q.id);
      if (correctOptionStandsOut(q.options, q.correct))
        warnings.push(
          `${file.path}: ${q.id} tiene la opción correcta mucho más larga que las demás; iguala su extensión`,
        );
      if (q.options.some((o) => ORDER_DEPENDENT.test(o)))
        warnings.push(
          `${file.path}: ${q.id} tiene una opción que depende del orden; se desordena al presentarla`,
        );
    }
  }

  for (const file of input.exams) {
    const parsed = ExamProfileSchema.safeParse(file.data);
    if (!parsed.success) {
      errors.push(...formatZodError(file.path, parsed.error));
      continue;
    }
    for (const m of parsed.data.modules) {
      if (!modulesById.has(m.moduleId))
        errors.push(`${file.path}: módulo desconocido "${m.moduleId}"`);
    }
    const ids = parsed.data.modules.map((m) => m.moduleId);
    if (new Set(ids).size !== ids.length) errors.push(`${file.path}: módulos repetidos`);
    if (parsed.data.scoring.testMinPoints > parsed.data.scoring.testMaxPoints)
      errors.push(`${file.path}: la nota mínima supera la máxima`);
  }

  return { errors, warnings, questionCount };
}
