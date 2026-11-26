import { PaperFileSchema, SqlFileSchema, type PaperExercise } from '../schemas/code';
import sqlExercises from '../../content/code/sql/exercises.json';

const schemaSources = import.meta.glob('../../content/code/sql/schemas/*.sql', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;
const paperFiles = import.meta.glob('../../content/code/paper/*.json', {
  eager: true,
  import: 'default',
});

export const sqlContent = SqlFileSchema.parse(sqlExercises);

export const schemaSql = new Map(
  Object.entries(schemaSources).map(([path, sql]) => [
    path
      .split('/')
      .pop()!
      .replace(/\.sql$/, ''),
    sql,
  ]),
);

export const paperExercises: PaperExercise[] = Object.values(paperFiles).flatMap((f) => {
  const file = PaperFileSchema.parse(f);
  return file.exercises.map((e) => ({ ...e, lang: file.lang }));
});

export const LANG_LABEL: Record<PaperExercise['lang'], string> = { java: 'Java', cpp: 'C++' };

export const RUBRIC = [
  { id: 'solves', label: 'Resuelve lo que pide el enunciado' },
  { id: 'compiles', label: 'Compila mentalmente: sintaxis, tipos e imports correctos' },
  { id: 'errors', label: 'Gestiona errores y casos límite' },
  { id: 'naming', label: 'Nombres claros y estructura legible' },
  { id: 'complexity', label: 'Complejidad y eficiencia adecuadas' },
] as const;
export const RUBRIC_LEVELS = [
  { value: 0, label: 'No' },
  { value: 1, label: 'En parte' },
  { value: 2, label: 'Sí' },
] as const;
