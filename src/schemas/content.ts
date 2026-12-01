import { z } from 'zod';

const nonEmpty = z.string().trim().min(1, 'no puede estar vacío');
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'debe ser un id en minúsculas separado por guiones');

export const PRIORITIES = ['very-low', 'low', 'medium', 'high'] as const;
export const PrioritySchema = z.enum(PRIORITIES);
export type Priority = z.infer<typeof PrioritySchema>;

export const TopicSchema = z.object({ id: slug, name: nonEmpty });
export type Topic = z.infer<typeof TopicSchema>;

export const ModuleSchema = z.object({
  id: slug,
  name: nonEmpty,
  topics: z.array(TopicSchema).min(1),
});
export type Module = z.infer<typeof ModuleSchema>;

export const ModulesFileSchema = z.object({ modules: z.array(ModuleSchema).min(1) });

export const QuestionSourceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('official'),
    body: nonEmpty,
    year: z.number().int().min(1980).max(2100),
    number: z.number().int().positive().optional(),
    exam: z.string().optional(),
  }),
  z.object({ type: z.literal('own'), author: z.string().optional() }),
  z.object({ type: z.literal('ai'), model: z.string().optional() }),
]);
export type QuestionSource = z.infer<typeof QuestionSourceSchema>;

export const QUESTION_STATUSES = ['unverified', 'verified', 'discarded'] as const;
export const QuestionStatusSchema = z.enum(QUESTION_STATUSES);
export type QuestionStatus = z.infer<typeof QuestionStatusSchema>;

export const QuestionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id con formato no válido'),
    moduleId: slug,
    topicId: slug,
    stem: nonEmpty,
    options: z.array(nonEmpty).min(3).max(4),
    correct: z.number().int().min(0),
    explanation: nonEmpty,
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    tags: z.array(nonEmpty),
    /** Optional: the bank questions carry no authorship. */
    source: QuestionSourceSchema.optional(),
    status: QuestionStatusSchema,
    review: z.object({ by: nonEmpty, at: nonEmpty, note: z.string().optional() }).optional(),
  })
  .superRefine((q, ctx) => {
    if (q.correct >= q.options.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['correct'],
        message: `respuesta fuera de rango (${q.correct}, hay ${q.options.length} opciones)`,
      });
    }
  });
export type Question = z.infer<typeof QuestionSchema>;

export const QuestionFileSchema = z.object({
  moduleId: slug,
  questions: z.array(QuestionSchema),
});
export type QuestionFile = z.infer<typeof QuestionFileSchema>;

export const PenaltySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('none') }),
  z.object({ type: z.literal('standard') }),
  z.object({ type: z.literal('custom'), value: z.number().min(0).max(1) }),
]);
export type Penalty = z.infer<typeof PenaltySchema>;

export const ExamProfileSchema = z.object({
  id: slug,
  name: nonEmpty,
  organization: nonEmpty,
  description: z.string(),
  examDate: z.iso.date(),
  examWindow: z.object({ from: z.iso.date(), to: z.iso.date() }).optional(),
  scoring: z.object({
    testMaxPoints: z.number().positive(),
    testMinPoints: z.number().min(0),
  }),
  priorityWeights: z.record(PrioritySchema, z.number().min(0)),
  modules: z
    .array(z.object({ moduleId: slug, priority: PrioritySchema, optional: z.boolean().optional() }))
    .min(1),
  mockDefaults: z.object({
    questionCount: z.number().int().positive(),
    minutes: z.number().int().positive(),
    optionsPerQuestion: z.union([z.literal(3), z.literal(4)]),
    penalty: PenaltySchema,
  }),
  notes: z.array(z.string()).optional(),
});
export type ExamProfile = z.infer<typeof ExamProfileSchema>;
