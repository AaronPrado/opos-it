import { describe, expect, it } from 'vitest';
import { compareResults, lastResult } from './sqlCompare';

const r = (columns: string[], values: (string | number | null)[][]) => ({ columns, values });

describe('compareResults', () => {
  const expected = r(
    ['nombre', 'n'],
    [
      ['Ana', 2],
      ['Luis', 1],
    ],
  );

  it('ignores column names and, when allowed, row order', () => {
    expect(
      compareResults(
        expected,
        r(
          ['a', 'b'],
          [
            ['Luis', 1],
            ['Ana', 2],
          ],
        ),
        false,
      ),
    ).toEqual({ ok: true });
  });

  it('detects wrong order when order matters', () => {
    const out = compareResults(
      expected,
      r(
        ['a', 'b'],
        [
          ['Luis', 1],
          ['Ana', 2],
        ],
      ),
      true,
    );
    expect(out.ok).toBe(false);
    expect(out.reason).toMatch(/orden/);
  });

  it('detects different number of columns or rows', () => {
    expect(compareResults(expected, r(['a'], [['Ana'], ['Luis']]), false).reason).toMatch(
      /1 columnas/,
    );
    expect(compareResults(expected, r(['a', 'b'], [['Ana', 2]]), false).reason).toMatch(/1 filas/);
  });

  it('compares values strictly but tolerates floating point noise', () => {
    expect(compareResults(r(['x'], [[0.3]]), r(['x'], [[0.1 + 0.2]]), false).ok).toBe(true);
    expect(compareResults(r(['x'], [[1]]), r(['x'], [['1']]), false).ok).toBe(false);
    expect(compareResults(r(['x'], [[null]]), r(['x'], [['NULL']]), false).ok).toBe(false);
    expect(
      compareResults(
        expected,
        r(
          ['a', 'b'],
          [
            ['Ana', 3],
            ['Luis', 1],
          ],
        ),
        false,
      ).ok,
    ).toBe(false);
  });

  it('treats duplicated rows as a multiset', () => {
    const a = r(['x'], [[1], [1], [2]]);
    expect(compareResults(a, r(['x'], [[1], [2], [2]]), false).ok).toBe(false);
  });
});

describe('lastResult', () => {
  it('takes the last statement with columns', () => {
    expect(lastResult([r(['a'], [[1]]), r(['b'], [[2]])])).toEqual(r(['b'], [[2]]));
    expect(lastResult([])).toEqual({ columns: [], values: [] });
  });
});
