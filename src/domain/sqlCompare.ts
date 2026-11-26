export type SqlValue = number | string | Uint8Array | null;

export interface QueryResult {
  columns: string[];
  values: SqlValue[][];
}

export interface CompareOutcome {
  ok: boolean;
  /** Spanish explanation for the user when the result differs. */
  reason?: string;
}

/** Numbers are compared rounded to 6 decimals to absorb floating point noise. */
function normalizeValue(v: SqlValue): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return `n:${Math.round(v * 1e6) / 1e6}`;
  if (v instanceof Uint8Array) return `b:${Array.from(v).join(',')}`;
  return `s:${v}`;
}

const rowKey = (row: SqlValue[]) => row.map(normalizeValue).join('\u0001');

/**
 * Compares the result of the user's query with the expected one, ignoring
 * column names (aliases may differ). Row order matters only if requested.
 */
export function compareResults(
  expected: QueryResult,
  actual: QueryResult,
  orderMatters: boolean,
): CompareOutcome {
  if (expected.columns.length !== actual.columns.length)
    return {
      ok: false,
      reason: `El resultado tiene ${actual.columns.length} columnas y se esperaban ${expected.columns.length}.`,
    };
  if (expected.values.length !== actual.values.length)
    return {
      ok: false,
      reason: `El resultado tiene ${actual.values.length} filas y se esperaban ${expected.values.length}.`,
    };
  const exp = expected.values.map(rowKey);
  const act = actual.values.map(rowKey);
  if (orderMatters) {
    const same = exp.every((k, i) => k === act[i]);
    if (same) return { ok: true };
    const sameSet = [...exp].sort().join('\n') === [...act].sort().join('\n');
    return {
      ok: false,
      reason: sameSet
        ? 'Las filas son correctas, pero el orden no es el pedido.'
        : 'Los valores no coinciden con los esperados (revisa también el orden de las columnas).',
    };
  }
  const ok = [...exp].sort().join('\n') === [...act].sort().join('\n');
  return ok
    ? { ok: true }
    : {
        ok: false,
        reason:
          'Los valores no coinciden con los esperados (revisa también el orden de las columnas).',
      };
}

/** Last statement that produced columns, or an empty result. */
export function lastResult(results: { columns: string[]; values: SqlValue[][] }[]): QueryResult {
  const last = [...results].reverse().find((r) => r.columns.length > 0);
  return last ? { columns: last.columns, values: last.values } : { columns: [], values: [] };
}
