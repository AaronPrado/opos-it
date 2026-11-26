import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs from 'sql.js';
import { PaperFileSchema, SqlFileSchema } from '../schemas/code';
import { compareResults, lastResult } from '../domain/sqlCompare';

const CODE = join(import.meta.dirname, '../../content/code');
const sqlFile = SqlFileSchema.parse(
  JSON.parse(readFileSync(join(CODE, 'sql/exercises.json'), 'utf8')),
);
const schemaSql = (id: string) => readFileSync(join(CODE, 'sql/schemas', `${id}.sql`), 'utf8');

describe('SQL practice content', async () => {
  const SQL = await initSqlJs();

  it('has a schema file for each schema and unique ids', () => {
    const files = readdirSync(join(CODE, 'sql/schemas')).map((f) => f.replace(/\.sql$/, ''));
    expect(files.sort()).toEqual(sqlFile.schemas.map((s) => s.id).sort());
    const ids = sqlFile.exercises.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(sqlFile.exercises.length).toBeGreaterThanOrEqual(15);
  });

  for (const ex of sqlFile.exercises) {
    it(`${ex.id}: the solution runs and returns rows`, () => {
      const db = new SQL.Database();
      db.exec(schemaSql(ex.schemaId));
      const res = lastResult(db.exec(ex.solution));
      expect(res.columns.length).toBeGreaterThan(0);
      expect(res.values.length).toBeGreaterThan(0);
      expect(compareResults(res, res, ex.orderMatters).ok).toBe(true);
      db.close();
    });
  }

  it('the "top 1" exercise has no tie at the top', () => {
    const db = new SQL.Database();
    db.exec(schemaSql('tienda'));
    const ex = sqlFile.exercises.find((e) => e.id === 'tienda-03')!;
    const all = lastResult(db.exec(ex.solution.replace(/LIMIT 1;?/, ';')));
    expect(all.values[0]![1]).not.toBe(all.values[1]![1]);
  });

  it('an equivalent query written differently is accepted', () => {
    const db = new SQL.Database();
    db.exec(schemaSql('empresa'));
    const ex = sqlFile.exercises.find((e) => e.id === 'empresa-02')!;
    const expected = lastResult(db.exec(ex.solution));
    const mine = lastResult(
      db.exec(
        'SELECT d.nombre, (SELECT COUNT(*) FROM empleados e WHERE e.dept_id = d.id) FROM departamentos d ORDER BY 2 DESC',
      ),
    );
    expect(compareResults(expected, mine, false).ok).toBe(true);
  });
});

describe('paper exercises content', () => {
  for (const lang of ['java', 'cpp']) {
    it(`${lang}.json is valid`, () => {
      const file = PaperFileSchema.parse(
        JSON.parse(readFileSync(join(CODE, `paper/${lang}.json`), 'utf8')),
      );
      expect(file.lang).toBe(lang);
      const ids = file.exercises.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(file.exercises.length).toBeGreaterThanOrEqual(lang === 'java' ? 10 : 5);
    });
  }
});
