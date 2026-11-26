import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import initSqlJs from 'sql.js';
import { validateContent } from '../src/content/validate';
import { PaperFileSchema, SqlFileSchema } from '../src/schemas/code';
import { lastResult } from '../src/domain/sqlCompare';
import { CONTENT_DIR, ROOT, loadContentFiles } from './content-files';

const input = loadContentFiles();
const report = validateContent(input);
const errors = [...report.errors];
const warnings = [...report.warnings];

async function validateCode() {
  const codeDir = join(CONTENT_DIR, 'code');
  const rel = (p: string) => relative(ROOT, p);
  const sqlPath = join(codeDir, 'sql/exercises.json');
  let sqlCount = 0;
  if (existsSync(sqlPath)) {
    const parsed = SqlFileSchema.safeParse(JSON.parse(readFileSync(sqlPath, 'utf8')));
    if (!parsed.success) {
      errors.push(
        ...parsed.error.issues.map((i) => `${rel(sqlPath)}: ${i.path.join('.')}: ${i.message}`),
      );
    } else {
      const SQL = await initSqlJs();
      const ids = new Set<string>();
      for (const ex of parsed.data.exercises) {
        sqlCount++;
        if (ids.has(ex.id)) errors.push(`${rel(sqlPath)}: id duplicado "${ex.id}"`);
        ids.add(ex.id);
        const schemaFile = join(codeDir, 'sql/schemas', `${ex.schemaId}.sql`);
        if (!parsed.data.schemas.some((s) => s.id === ex.schemaId) || !existsSync(schemaFile)) {
          errors.push(`${rel(sqlPath)}: ${ex.id}: esquema "${ex.schemaId}" desconocido`);
          continue;
        }
        const db = new SQL.Database();
        try {
          db.exec(readFileSync(schemaFile, 'utf8'));
          const res = lastResult(db.exec(ex.solution));
          if (!res.values.length)
            warnings.push(`${rel(sqlPath)}: ${ex.id}: la solución no devuelve filas`);
        } catch (e) {
          errors.push(`${rel(sqlPath)}: ${ex.id}: la solución falla: ${(e as Error).message}`);
        } finally {
          db.close();
        }
      }
    }
  }
  let paperCount = 0;
  const paperDir = join(codeDir, 'paper');
  if (existsSync(paperDir)) {
    for (const f of readdirSync(paperDir).filter((x) => x.endsWith('.json'))) {
      const path = join(paperDir, f);
      const parsed = PaperFileSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')));
      if (!parsed.success) {
        errors.push(
          ...parsed.error.issues.map((i) => `${rel(path)}: ${i.path.join('.')}: ${i.message}`),
        );
        continue;
      }
      if (f !== `${parsed.data.lang}.json`)
        errors.push(`${rel(path)}: debería llamarse ${parsed.data.lang}.json`);
      const ids = parsed.data.exercises.map((e) => e.id);
      if (new Set(ids).size !== ids.length) errors.push(`${rel(path)}: ids duplicados`);
      paperCount += ids.length;
    }
  }
  return { sqlCount, paperCount };
}

const { sqlCount, paperCount } = await validateCode();
for (const w of warnings) console.warn(`aviso: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(
  `\n${input.questionFiles.length} ficheros de preguntas, ${report.questionCount} preguntas, ` +
    `${input.exams.length} perfiles de examen, ${sqlCount} ejercicios SQL, ${paperCount} ejercicios en papel. ` +
    `${errors.length} errores, ${warnings.length} avisos.`,
);
process.exit(errors.length ? 1 : 0);
