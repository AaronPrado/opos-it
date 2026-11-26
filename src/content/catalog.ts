import {
  ExamProfileSchema,
  ModulesFileSchema,
  QuestionFileSchema,
  type ExamProfile,
  type Module,
  type Priority,
  type Question,
} from '../schemas/content';

export interface Catalog {
  modules: Module[];
  modulesById: Map<string, Module>;
  questions: Question[];
  questionsById: Map<string, Question>;
  exams: ExamProfile[];
  examsById: Map<string, ExamProfile>;
}

export interface CatalogInput {
  modules: unknown;
  questionFiles: unknown[];
  exams: unknown[];
}

/** Parses raw JSON into a catalog. Throws on invalid content (CI runs validate:content first). */
export function buildCatalog(input: CatalogInput): Catalog {
  const { modules } = ModulesFileSchema.parse(input.modules);
  const questions = input.questionFiles.flatMap((f) => QuestionFileSchema.parse(f).questions);
  const exams = input.exams.map((e) => ExamProfileSchema.parse(e));
  return {
    modules,
    modulesById: new Map(modules.map((m) => [m.id, m])),
    questions,
    questionsById: new Map(questions.map((q) => [q.id, q])),
    exams,
    examsById: new Map(exams.map((e) => [e.id, e])),
  };
}

export interface ProfileModule {
  module: Module;
  priority: Priority;
  weight: number;
  optional: boolean;
}

/** Modules of a profile, in profile order, with user priority overrides applied. */
export function profileModules(
  catalog: Catalog,
  exam: ExamProfile,
  overrides: Partial<Record<string, Priority>> = {},
): ProfileModule[] {
  return exam.modules.flatMap((pm) => {
    const module = catalog.modulesById.get(pm.moduleId);
    if (!module) return [];
    const priority = overrides[pm.moduleId] ?? pm.priority;
    return [
      {
        module,
        priority,
        weight: exam.priorityWeights[priority] ?? 0,
        optional: pm.optional ?? false,
      },
    ];
  });
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
  'very-low': 'Muy baja',
};
