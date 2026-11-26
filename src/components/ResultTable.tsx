import type { QueryResult, SqlValue } from '../domain/sqlCompare';

const MAX_ROWS = 200;

const show = (v: SqlValue) =>
  v === null ? (
    <span className="muted italic">NULL</span>
  ) : v instanceof Uint8Array ? (
    '(binario)'
  ) : (
    String(v)
  );

export function ResultTable({ result }: { result: QueryResult }) {
  if (!result.columns.length) return <p className="muted">La sentencia no ha devuelto filas.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse font-mono text-sm">
        <thead>
          <tr>
            {result.columns.map((c, i) => (
              <th
                key={i}
                className="border border-slate-300 px-2 py-1 text-left dark:border-slate-700"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.values.slice(0, MAX_ROWS).map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j} className="border border-slate-300 px-2 py-1 dark:border-slate-700">
                  {show(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted mt-1">
        {result.values.length} {result.values.length === 1 ? 'fila' : 'filas'}
        {result.values.length > MAX_ROWS && ` (se muestran ${MAX_ROWS})`}
      </p>
    </div>
  );
}
