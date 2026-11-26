import initSqlJs, { type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { lastResult, type QueryResult } from '../../domain/sqlCompare';

let sqlPromise: Promise<SqlJsStatic> | null = null;

/** Loads the SQLite WebAssembly module once. */
export function loadSql(): Promise<SqlJsStatic> {
  sqlPromise ??= initSqlJs({ locateFile: () => wasmUrl });
  return sqlPromise;
}

export interface RunOutcome {
  result?: QueryResult;
  error?: string;
  ms: number;
}

/** Runs a query on a fresh in-memory copy of the schema, so the data never changes between runs. */
export async function runOnSchema(schemaSql: string, query: string): Promise<RunOutcome> {
  const SQL = await loadSql();
  const db = new SQL.Database();
  const start = performance.now();
  try {
    db.exec(schemaSql);
    const result = lastResult(db.exec(query));
    return { result, ms: performance.now() - start };
  } catch (e) {
    return { error: (e as Error).message, ms: performance.now() - start };
  } finally {
    db.close();
  }
}
