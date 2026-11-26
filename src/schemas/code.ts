import { z } from 'zod';

const nonEmpty = z.string().trim().min(1, 'no puede estar vacío');
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id no válido');

export const SqlFileSchema = z.object({
  schemas: z.array(z.object({ id: slug, name: nonEmpty, description: nonEmpty })).min(1),
  exercises: z
    .array(
      z.object({
        id: slug,
        schemaId: slug,
        difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        title: nonEmpty,
        prompt: nonEmpty,
        solution: nonEmpty,
        orderMatters: z.boolean(),
      }),
    )
    .min(1),
});
export type SqlFile = z.infer<typeof SqlFileSchema>;
export type SqlExercise = SqlFile['exercises'][number];

export const PaperFileSchema = z.object({
  lang: z.enum(['java', 'cpp']),
  exercises: z
    .array(
      z.object({
        id: slug,
        title: nonEmpty,
        difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        minutes: z.number().int().min(1).max(180),
        topics: z.array(nonEmpty),
        prompt: nonEmpty,
        modelSolution: nonEmpty,
        notes: nonEmpty,
      }),
    )
    .min(1),
});
export type PaperFile = z.infer<typeof PaperFileSchema>;
export type PaperExercise = PaperFile['exercises'][number] & { lang: PaperFile['lang'] };
