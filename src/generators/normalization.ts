import { randomInt, type Rng } from '../domain/random';
import { rngFor, type Exercise, type Generator } from './types';

export interface FD {
  lhs: string[];
  rhs: string;
}

export type NormalForm = '1FN' | '2FN' | '3FN' | 'FNBC';
export const NORMAL_FORMS: NormalForm[] = ['1FN', '2FN', '3FN', 'FNBC'];

const sortAttrs = (a: Iterable<string>) => [...a].sort();
const fmtSet = (a: Iterable<string>) => sortAttrs(a).join('');
export const fmtFd = (fd: FD) => `${fmtSet(fd.lhs)} → ${fd.rhs}`;

export function closure(attrs: Iterable<string>, fds: readonly FD[]): Set<string> {
  const result = new Set(attrs);
  let changed = true;
  while (changed) {
    changed = false;
    for (const fd of fds) {
      if (!result.has(fd.rhs) && fd.lhs.every((a) => result.has(a))) {
        result.add(fd.rhs);
        changed = true;
      }
    }
  }
  return result;
}

function subsets<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let mask = 1; mask < 1 << items.length; mask++)
    out.push(items.filter((_, i) => mask & (1 << i)));
  return out;
}

export function isSuperkey(attrs: readonly string[], all: readonly string[], fds: readonly FD[]) {
  return closure(attrs, fds).size === all.length;
}

/** All candidate keys (minimal superkeys), by brute force (fine for up to ~8 attributes). */
export function candidateKeys(all: readonly string[], fds: readonly FD[]): string[][] {
  const supers = subsets(all)
    .filter((s) => isSuperkey(s, all, fds))
    .sort((a, b) => a.length - b.length);
  const keys: string[][] = [];
  for (const s of supers) if (!keys.some((k) => k.every((a) => s.includes(a)))) keys.push(s);
  return keys.map(sortAttrs);
}

export interface NfAnalysis {
  keys: string[][];
  prime: Set<string>;
  /** Partial dependencies: a proper subset of a key determines a non-prime attribute. */
  partial: { subset: string[]; attr: string; key: string[] }[];
  /** FDs that break 3NF (lhs not a superkey and rhs not prime). */
  violates3: FD[];
  /** FDs that break BCNF (lhs not a superkey). */
  violatesBc: FD[];
  form: NormalForm;
}

/** Highest normal form of a relation (assumed to be in 1NF: atomic attributes). */
export function analyze(all: readonly string[], fds: readonly FD[]): NfAnalysis {
  const keys = candidateKeys(all, fds);
  const prime = new Set(keys.flat());
  const partial: NfAnalysis['partial'] = [];
  for (const key of keys) {
    if (key.length < 2) continue;
    for (const subset of subsets(key).filter((s) => s.length < key.length)) {
      for (const attr of closure(subset, fds)) {
        if (
          !prime.has(attr) &&
          !subset.includes(attr) &&
          !partial.some((p) => p.attr === attr && fmtSet(p.subset) === fmtSet(subset))
        )
          partial.push({ subset, attr, key });
      }
    }
  }
  const nonTrivial = fds.filter((fd) => !fd.lhs.includes(fd.rhs));
  const violatesBc = nonTrivial.filter((fd) => !isSuperkey(fd.lhs, all, fds));
  const violates3 = violatesBc.filter((fd) => !prime.has(fd.rhs));
  const form: NormalForm = partial.length
    ? '1FN'
    : violates3.length
      ? '2FN'
      : violatesBc.length
        ? '3FN'
        : 'FNBC';
  return { keys, prime, partial, violates3, violatesBc, form };
}

function randomFds(attrs: string[], rng: Rng): FD[] {
  const count = randomInt(2, attrs.length, rng);
  const fds: FD[] = [];
  for (let i = 0; i < count * 3 && fds.length < count; i++) {
    const lhsSize = rng() < 0.6 ? 1 : 2;
    const pool = attrs.slice();
    const lhs: string[] = [];
    while (lhs.length < lhsSize) lhs.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]!);
    const rhs = pool[Math.floor(rng() * pool.length)]!;
    const key = `${fmtSet(lhs)}>${rhs}`;
    if (!fds.some((f) => `${fmtSet(f.lhs)}>${f.rhs}` === key))
      fds.push({ lhs: sortAttrs(lhs), rhs });
  }
  return fds;
}

/** A relation whose highest normal form is `target` (best effort, deterministic for a seed). */
export function generateRelation(rng: Rng, target: NormalForm): { attrs: string[]; fds: FD[] } {
  let last = { attrs: ['A', 'B', 'C'], fds: [] as FD[] };
  for (let attempt = 0; attempt < 400; attempt++) {
    const n = randomInt(4, 6, rng);
    const attrs = 'ABCDEF'.slice(0, n).split('');
    const fds = randomFds(attrs, rng);
    last = { attrs, fds };
    // Avoid trivial relations whose only key is the whole set of attributes.
    const a = analyze(attrs, fds);
    if (a.keys.some((k) => k.length === attrs.length)) continue;
    if (a.form === target) return last;
  }
  return last;
}

export function explain(fds: readonly FD[], a: NfAnalysis): string {
  const lines: string[] = [];
  lines.push(
    `**Claves candidatas:** ${a.keys.map((k) => `{${k.join(', ')}}`).join(', ')}. ` +
      a.keys.map((k) => `${fmtSet(k)}⁺ = ${fmtSet(closure(k, fds))}`).join('; ') +
      '.',
  );
  lines.push(`**Atributos primos:** ${sortAttrs(a.prime).join(', ') || 'ninguno'}.`);
  lines.push('');
  lines.push('- **1FN:** se supone que los atributos son atómicos.');
  if (a.partial.length) {
    const p = a.partial[0]!;
    lines.push(
      `- **2FN: no.** Hay una dependencia parcial: ${fmtSet(p.subset)} → ${p.attr}, donde ${fmtSet(p.subset)} es solo una parte de la clave ${fmtSet(p.key)} y ${p.attr} no es primo.`,
    );
    return lines.join('\n') + `\n\nForma normal más alta: **1FN**.`;
  }
  lines.push('- **2FN: sí.** Ningún atributo no primo depende de una parte propia de una clave.');
  if (a.violates3.length) {
    const fd = a.violates3[0]!;
    lines.push(
      `- **3FN: no.** ${fmtFd(fd)}: ${fmtSet(fd.lhs)} no es superclave (${fmtSet(fd.lhs)}⁺ = ${fmtSet(closure(fd.lhs, fds))}) y ${fd.rhs} no es primo (dependencia transitiva).`,
    );
    return lines.join('\n') + `\n\nForma normal más alta: **2FN**.`;
  }
  lines.push(
    '- **3FN: sí.** En cada dependencia, el determinante es superclave o el atributo determinado es primo.',
  );
  if (a.violatesBc.length) {
    const fd = a.violatesBc[0]!;
    lines.push(
      `- **FNBC: no.** ${fmtFd(fd)}: ${fmtSet(fd.lhs)} no es superclave, aunque ${fd.rhs} sea primo.`,
    );
    return lines.join('\n') + `\n\nForma normal más alta: **3FN**.`;
  }
  lines.push('- **FNBC: sí.** Todos los determinantes son superclaves.');
  return lines.join('\n') + `\n\nForma normal más alta: **FNBC**.`;
}

function generate(seed: number, variant: string): Exercise {
  const rng = rngFor(seed);
  const target = NORMAL_FORMS[Math.floor(rng() * 4)]!;
  const { attrs, fds } = generateRelation(rng, target);
  const a = analyze(attrs, fds);
  const showKeys = variant === 'with-keys';
  return {
    generatorId: 'normalization',
    variant,
    seed,
    prompt: [
      `Sea la relación **R(${attrs.join(', ')})**, con atributos atómicos y estas dependencias funcionales:`,
      '',
      fds.map((fd) => `- ${fmtFd(fd)}`).join('\n'),
      '',
      showKeys ? `Claves candidatas: ${a.keys.map((k) => fmtSet(k)).join(', ')}.\n` : '',
      '¿Cuál es la forma normal más alta en la que está R?',
    ].join('\n'),
    choices: { options: NORMAL_FORMS.slice(), correct: NORMAL_FORMS.indexOf(a.form) },
    solution: explain(fds, a),
  };
}

export const normalizationGenerator: Generator = {
  id: 'normalization',
  name: 'Normalización',
  description: 'Dada una relación con dependencias funcionales, indica su forma normal más alta.',
  moduleId: 'bd',
  topicId: 'normalizacion',
  variants: [
    { id: 'with-keys', label: 'Con las claves dadas' },
    { id: 'find-keys', label: 'Calculando las claves' },
  ],
  generate,
};
