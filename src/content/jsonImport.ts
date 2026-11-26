import { QuestionSchema, type Module, type Question } from '../schemas/content';
import { checkQuestion } from './validate';

export interface JsonImportResult {
  questions: Question[];
  errors: string[];
}

/**
 * Accepts a question file ({ moduleId, questions }), { questions } or a plain array.
 * Rejects ids that already exist or are repeated in the batch.
 */
export function parseQuestionsJson(
  text: string,
  modules: readonly Module[],
  existingIds: ReadonlySet<string>,
): JsonImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { questions: [], errors: [`JSON no válido: ${(e as Error).message}`] };
  }
  const list: unknown[] = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { questions?: unknown }).questions)
      ? (data as { questions: unknown[] }).questions
      : [];
  if (!list.length)
    return { questions: [], errors: ['No se han encontrado preguntas en el fichero.'] };

  const modulesById = new Map(modules.map((m) => [m.id, m]));
  const seen = new Set<string>();
  const questions: Question[] = [];
  const errors: string[] = [];
  list.forEach((raw, i) => {
    const label = `Pregunta ${i + 1}`;
    const parsed = QuestionSchema.safeParse(raw);
    if (!parsed.success) {
      const id = (raw as { id?: unknown })?.id;
      errors.push(
        `${typeof id === 'string' ? id : label}: ` +
          parsed.error.issues
            .map((iss) => `${iss.path.join('.') || '(raíz)'}: ${iss.message}`)
            .join('; '),
      );
      return;
    }
    const q = parsed.data;
    if (existingIds.has(q.id))
      return void errors.push(`${q.id}: ya existe una pregunta con ese id`);
    if (seen.has(q.id)) return void errors.push(`${q.id}: id repetido en el fichero`);
    const problems = checkQuestion(q, modulesById);
    if (problems.length) return void errors.push(...problems);
    seen.add(q.id);
    questions.push(q);
  });
  return { questions, errors };
}
